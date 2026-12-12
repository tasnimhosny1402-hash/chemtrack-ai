from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg.errors import UniqueViolation
from pydantic import Field, StringConstraints

from ..access.accounts import create_account, set_roles, validate_roles
from ..access.catalog import features_for
from ..access.identity import Identity, Input, NewPassword, Username, record_event
from ..access.policy import ORGANIZATION_ROLES, TEAM_MANAGER_ROLES, Permission, Role
from ..registration.service import Origin
from .dependencies import Database, require

router = APIRouter(prefix="/admin", tags=["Access administration"])
Administrator = Annotated[Identity, Depends(require(Permission.MANAGE_ACCESS))]
RoleSet = Annotated[set[Role], Field(min_length=1)]


class Organization(Input):
    name: Annotated[str, StringConstraints(min_length=1, max_length=100, strip_whitespace=True)]
    kind: str


class Account(Input):
    username: Username
    password: NewPassword
    organization_id: UUID
    roles: RoleSet
    team_manager: bool = False


class AccessChange(Input):
    roles: RoleSet
    active: bool
    team_manager: bool | None = None


@router.get("/directory")
def directory(user: Administrator, db: Database):
    return {
        "features": features_for(list(Role)),
        "allowed_roles": {k: sorted(v) for k, v in ORGANIZATION_ROLES.items()},
        "organizations": db.execute("""SELECT o.id, o.name, o.kind, l.number AS license_number, l.expires_on
            FROM organizations o LEFT JOIN importer_licenses l ON l.organization_id=o.id ORDER BY o.name""").fetchall(),
        "warehouses": db.execute("SELECT id,name_ar,name_en FROM warehouses ORDER BY id").fetchall(),
        "accounts": db.execute("""SELECT a.id, username, organization_id, active, team_manager,
                                  (SELECT warehouse_id FROM warehouse_assignments WHERE account_id=a.id) AS warehouse_id,
                                  ARRAY(SELECT origin FROM customs_jurisdictions WHERE account_id=a.id ORDER BY origin) AS origins,
                                  ARRAY(SELECT origin FROM traffic_jurisdictions WHERE account_id=a.id ORDER BY origin) AS traffic_origins,
                                  ARRAY(SELECT role FROM account_roles WHERE account_id = a.id ORDER BY role) AS roles
                                  FROM accounts a ORDER BY username""").fetchall(),
    }


@router.post("/organizations", status_code=201)
def add_organization(data: Organization, user: Administrator, db: Database):
    if data.kind not in ORGANIZATION_ROLES:
        raise HTTPException(422, "Unknown organization type")
    try:
        row = db.execute(
            "INSERT INTO organizations(name, kind) VALUES (%s, %s) RETURNING id, name, kind",
            (data.name, data.kind),
        ).fetchone()
    except UniqueViolation:
        raise HTTPException(409, "Organization name already exists") from None
    record_event(db, user.id, user.organization_id, "organization.created", row["id"])
    return row


@router.post("/accounts", status_code=201)
def add_account(data: Account, user: Administrator, db: Database):
    org = db.execute("SELECT id, kind FROM organizations WHERE id = %s", (data.organization_id,)).fetchone()
    if org is None:
        raise HTTPException(404, "Organization not found")
    try:
        return create_account(db, data.username, data.password, org, data.roles, user, team_manager=data.team_manager)
    except UniqueViolation:
        raise HTTPException(409, "Username already exists") from None
    except ValueError as error:
        raise HTTPException(422, str(error)) from None


@router.patch("/accounts/{account_id}", status_code=204)
def update_access(account_id: UUID, data: AccessChange, user: Administrator, db: Database):
    if user.id == account_id:
        raise HTTPException(409, "Another administrator must change your own access")
    # Serialize administration changes and recheck the actor to prevent concurrent mutual lockout.
    db.execute("SELECT pg_advisory_xact_lock(91850218)")
    allowed = db.execute(
        """SELECT a.id FROM accounts a JOIN account_roles r ON r.account_id = a.id
                            WHERE a.id = %s AND a.active AND r.role = 'admin'""",
        (user.id,),
    ).fetchone()
    if not allowed:
        raise HTTPException(403, "Administrator access required")
    row = db.execute(
        """SELECT o.kind, a.active, a.team_manager, ARRAY(SELECT role FROM account_roles WHERE account_id = a.id ORDER BY role) AS roles
                        FROM accounts a JOIN organizations o ON a.organization_id = o.id
                        WHERE a.id = %s FOR UPDATE OF a""",
        (account_id,),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Account not found")
    try:
        validate_roles(row["kind"], data.roles)
    except ValueError as error:
        raise HTTPException(422, str(error)) from None
    eligible = bool(data.active and data.roles & TEAM_MANAGER_ROLES)
    if data.team_manager and not eligible:
        raise HTTPException(422, "Choose an active organization supervisor")
    manager = eligible and (row["team_manager"] if data.team_manager is None else data.team_manager)
    db.execute("UPDATE accounts SET active=%s,team_manager=%s,carrier_suspended=false WHERE id=%s", (data.active, manager, account_id))
    set_roles(db, account_id, data.roles)
    if not data.active or Role.WAREHOUSE not in data.roles:
        db.execute("DELETE FROM warehouse_assignments WHERE account_id=%s", (account_id,))
    if not data.active or Role.TRAFFIC not in data.roles:
        db.execute("DELETE FROM traffic_jurisdictions WHERE account_id=%s", (account_id,))
    if not data.active or Role.CUSTOMS not in data.roles:
        db.execute("DELETE FROM customs_jurisdictions WHERE account_id=%s", (account_id,))
    db.execute("DELETE FROM access_sessions WHERE account_id = %s", (account_id,))
    record_event(
        db,
        user.id,
        user.organization_id,
        "account.access_changed",
        account_id,
        {
            "previous": {"roles": row["roles"], "active": row["active"], "team_manager": row["team_manager"]},
            "current": {"roles": sorted(data.roles), "active": data.active, "team_manager": manager},
        },
    )


class ImporterLicense(Input):
    number: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    expires_on: date


@router.put("/organizations/{organization_id}/importer-license", status_code=204)
def set_importer_license(organization_id: UUID, data: ImporterLicense, user: Administrator, db: Database):
    org = db.execute("SELECT kind FROM organizations WHERE id=%s FOR UPDATE", (organization_id,)).fetchone()
    if not org or org["kind"] != "importer":
        raise HTTPException(404, "Importer organization not found")
    try:
        db.execute(
            """INSERT INTO importer_licenses (organization_id, number, expires_on) VALUES (%s,%s,%s)
                      ON CONFLICT (organization_id) DO UPDATE SET number=excluded.number, expires_on=excluded.expires_on""",
            (organization_id, data.number, data.expires_on),
        )
    except UniqueViolation:
        raise HTTPException(409, "License already assigned to another organization") from None
    record_event(
        db,
        user.id,
        user.organization_id,
        "organization.license_recorded",
        organization_id,
        data.model_dump(mode="json"),
    )


class Jurisdiction(Input):
    origins: set[Origin]


@router.put("/accounts/{account_id}/customs-jurisdiction", status_code=204)
def set_jurisdiction(account_id: UUID, data: Jurisdiction, user: Administrator, db: Database):
    officer = db.execute(
        """SELECT a.id FROM accounts a JOIN account_roles r ON r.account_id=a.id
           WHERE a.id=%s AND a.active AND r.role='customs' FOR UPDATE OF a""", (account_id,),
    ).fetchone()
    if not officer:
        raise HTTPException(404, "Active customs officer not found")
    previous = db.execute("DELETE FROM customs_jurisdictions WHERE account_id=%s RETURNING origin",
                          (account_id,)).fetchall()
    for origin in sorted(data.origins):
        db.execute("INSERT INTO customs_jurisdictions(account_id, origin) VALUES (%s,%s)", (account_id, origin))
    record_event(db, user.id, user.organization_id, "account.customs_jurisdiction", account_id,
                 {"previous": sorted(r["origin"] for r in previous), "current": sorted(data.origins)})


@router.put("/accounts/{account_id}/traffic-jurisdiction", status_code=204)
def set_traffic_jurisdiction(account_id: UUID, data: Jurisdiction, user: Administrator, db: Database):
    officer = db.execute(
        """SELECT a.id FROM accounts a JOIN account_roles r ON r.account_id=a.id
           JOIN organizations o ON o.id=a.organization_id
           WHERE a.id=%s AND a.active AND r.role='traffic' AND o.kind='traffic' FOR UPDATE OF a""",
        (account_id,),
    ).fetchone()
    if not officer:
        raise HTTPException(404, "Active traffic officer not found")
    previous = db.execute("DELETE FROM traffic_jurisdictions WHERE account_id=%s RETURNING origin",
                          (account_id,)).fetchall()
    for origin in sorted(data.origins):
        db.execute("INSERT INTO traffic_jurisdictions(account_id, origin) VALUES (%s,%s)", (account_id, origin))
    record_event(db, user.id, user.organization_id, "account.traffic_jurisdiction", account_id,
                 {"previous": sorted(r["origin"] for r in previous), "current": sorted(data.origins)})
