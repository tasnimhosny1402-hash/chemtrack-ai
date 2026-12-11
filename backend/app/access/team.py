from fastapi import HTTPException
from psycopg.errors import UniqueViolation

from .accounts import create_account
from .identity import record_event
from .policy import ORGANIZATION_ROLES, Role


def context(db, user):
    # Assignment and access editors take an exclusive lock on the same account row.
    org = db.execute(
        """SELECT o.id,o.kind FROM accounts a JOIN organizations o ON o.id=a.organization_id
                        WHERE a.id=%s AND a.active AND a.team_manager FOR SHARE OF a""",
        (user.id,),
    ).fetchone()
    if not org or org["kind"] == "platform":
        raise HTTPException(403, "Organization manager required")
    facility = None
    origins = []
    if org["kind"] == "warehouse":
        row = db.execute(
            "SELECT warehouse_id FROM warehouse_assignments WHERE account_id=%s", (user.id,)
        ).fetchone()
        facility = row["warehouse_id"] if row else None
    if org["kind"] == "customs":
        origins = [
            r["origin"]
            for r in db.execute(
                "SELECT origin FROM customs_jurisdictions WHERE account_id=%s ORDER BY origin", (user.id,)
            )
        ]
    return org, facility, origins


def directory(db, user):
    org, facility, origins = context(db, user)
    condition = ""
    args = [org["id"]]
    if org["kind"] == "warehouse":
        condition = " AND EXISTS (SELECT 1 FROM warehouse_assignments w WHERE w.account_id=a.id AND w.warehouse_id=%s)"
        args.append(facility)
    elif org["kind"] == "customs":
        condition = """ AND EXISTS (SELECT 1 FROM customs_jurisdictions j WHERE j.account_id=a.id)
                        AND NOT EXISTS (SELECT 1 FROM customs_jurisdictions j WHERE j.account_id=a.id
                                        AND NOT (j.origin=ANY(%s::text[])))"""
        args.append(origins)
    accounts = db.execute(
        """SELECT a.id,a.username,a.active,a.team_manager,
                           ARRAY(SELECT role FROM account_roles WHERE account_id=a.id ORDER BY role) AS roles,
                           d.driver_id FROM accounts a LEFT JOIN driver_links d ON d.account_id=a.id
                           WHERE a.organization_id=%s"""
        + condition
        + " ORDER BY a.username",
        args,
    ).fetchall()
    drivers = []
    if org["kind"] == "carrier":
        drivers = db.execute(
            """SELECT d.id,d.name_ar,d.name_en FROM drivers d
                                JOIN carrier_links c ON c.carrier_id=d.carrier_id
                                WHERE c.organization_id=%s AND NOT EXISTS
                                (SELECT 1 FROM driver_links l WHERE l.driver_id=d.id) ORDER BY d.id""",
            (org["id"],),
        ).fetchall()
    return {
        "accounts": accounts,
        "drivers": drivers,
        "roles": sorted(ORGANIZATION_ROLES[org["kind"]]),
        "warehouse_id": facility,
        "origins": origins,
    }


def bind_driver(db, user, account_id, driver_id):
    fleet = db.execute(
        """SELECT c.id AS carrier_id FROM carriers c JOIN drivers d ON d.carrier_id=c.id
                          JOIN carrier_links l ON l.carrier_id=c.id
                          WHERE l.organization_id=%s AND d.id=%s FOR UPDATE OF c""",
        (user.organization_id, driver_id),
    ).fetchone()
    # Admin fleet edits lock the carrier before checking their expected directory version.
    if (
        not fleet
        or not db.execute(
            "SELECT 1 FROM carrier_links WHERE carrier_id=%s AND organization_id=%s",
            (fleet["carrier_id"], user.organization_id),
        ).fetchone()
    ):
        raise HTTPException(404, "Driver not found in your fleet")
    if not db.execute(
        """SELECT a.id FROM accounts a JOIN account_roles r ON r.account_id=a.id
                         WHERE a.id=%s AND a.organization_id=%s AND a.active AND r.role='driver' FOR SHARE OF a""",
        (account_id, user.organization_id),
    ).fetchone():
        raise HTTPException(404, "Driver account not found")
    try:
        if db.execute(
            "SELECT 1 FROM driver_links WHERE account_id=%s AND driver_id=%s", (account_id, driver_id)
        ).fetchone():
            return
        db.execute("INSERT INTO driver_links(driver_id,account_id) VALUES (%s,%s)", (driver_id, account_id))
    except UniqueViolation:
        raise HTTPException(409, "Driver or account already linked") from None
    db.execute("UPDATE carrier_links SET version=version+1 WHERE carrier_id=%s", (fleet["carrier_id"],))
    record_event(
        db, user.id, user.organization_id, "team.driver_linked", account_id, {"driver_id": driver_id}
    )


def add(db, user, data):
    org, facility, origins = context(db, user)
    if data.role not in ORGANIZATION_ROLES[org["kind"]] or (data.driver_id and data.role != Role.DRIVER):
        raise HTTPException(422, "Choose a role within your organization")
    if (data.role == Role.WAREHOUSE and not facility) or (data.role == Role.CUSTOMS and not origins):
        raise HTTPException(409, "Your account needs a facility or customs assignment first")
    try:
        account = create_account(db, data.username, data.password, org, {data.role}, user)
    except UniqueViolation:
        raise HTTPException(409, "Username unavailable") from None
    if data.driver_id:
        bind_driver(db, user, account["id"], data.driver_id)
    if facility:
        db.execute("INSERT INTO warehouse_assignments VALUES (%s,%s)", (account["id"], facility))
    for origin in origins:
        db.execute(
            "INSERT INTO customs_jurisdictions(account_id,origin) VALUES (%s,%s)", (account["id"], origin)
        )
    record_event(
        db,
        user.id,
        user.organization_id,
        "team.member_added",
        account["id"],
        {"role": data.role, "warehouse_id": facility, "origins": origins},
    )
    return account
