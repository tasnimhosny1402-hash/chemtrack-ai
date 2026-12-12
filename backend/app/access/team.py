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


def provisionable_roles(kind):
    return {Role.DRIVER} if kind == "carrier" else ORGANIZATION_ROLES[kind]


# An account with additional duties is administered by the platform administrator.
DRIVER_ACCOUNT = """NOT a.team_manager
    AND EXISTS (SELECT 1 FROM account_roles r WHERE r.account_id=a.id AND r.role='driver')
    AND NOT EXISTS (SELECT 1 FROM account_roles r WHERE r.account_id=a.id AND r.role<>'driver')"""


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
    elif org["kind"] == "carrier":
        condition = " AND " + DRIVER_ACCOUNT
    accounts = db.execute(
        """SELECT a.id,a.username,a.active,a.team_manager,a.carrier_suspended,
                           ARRAY(SELECT role FROM account_roles WHERE account_id=a.id ORDER BY role) AS roles,
                           d.driver_id, profile.name_ar AS driver_name_ar, profile.name_en AS driver_name_en
                           FROM accounts a LEFT JOIN driver_links d ON d.account_id=a.id
                           LEFT JOIN drivers profile ON profile.id=d.driver_id
                           WHERE a.organization_id=%s"""
        + condition
        + " ORDER BY a.username",
        args,
    ).fetchall()
    drivers = []
    if org["kind"] == "carrier":
        # Show the manager a summary without putting license numbers in the account list.
        statuses = db.execute(
            """SELECT l.account_id, CASE
                   WHEN p.version IS NULL OR cardinality(p.material_ids)=0 THEN 'missing'
                   WHEN LEAST(d.expires_on,p.license_expiry,p.eligibility_expiry)
                        < (now() AT TIME ZONE 'Asia/Muscat')::date THEN 'expired'
                   ELSE 'current' END AS status
               FROM carrier_links c JOIN drivers d ON d.carrier_id=c.carrier_id
               JOIN driver_links l ON l.driver_id=d.id
               LEFT JOIN driver_credentials p ON p.organization_id=c.organization_id
                   AND p.driver_id=d.id AND p.account_id=l.account_id
               WHERE c.organization_id=%s""", (org["id"],),
        ).fetchall()
        by_account = {r["account_id"]: r["status"] for r in statuses}
        for account in accounts:
            account["credentials"] = by_account.get(account["id"])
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
        "roles": sorted(provisionable_roles(org["kind"])),
        "warehouse_id": facility,
        "origins": origins,
    }


def driver_account(db, user, account_id):
    # Lock the target before reading its roles. Admin access changes use the same lock.
    account = db.execute(
        """SELECT a.active,a.carrier_suspended FROM accounts a WHERE a.id=%s AND a.organization_id=%s
           AND """ + DRIVER_ACCOUNT + " FOR UPDATE OF a",
        (account_id, user.organization_id),
    ).fetchone()
    if not account or not db.execute(
        "SELECT 1 FROM accounts a WHERE a.id=%s AND " + DRIVER_ACCOUNT, (account_id,)
    ).fetchone():
        raise HTTPException(404, "Driver account not found")
    return account


def set_driver_active(db, user, account_id, active):
    org, _, _ = context(db, user)
    if org["kind"] != "carrier":
        raise HTTPException(403, "Carrier manager required")
    account = driver_account(db, user, account_id)
    if active == account["active"]:
        return
    if active and not account["carrier_suspended"]:
        raise HTTPException(403, "Only the administrator can restore this account")
    db.execute("UPDATE accounts SET active=%s,carrier_suspended=%s WHERE id=%s", (active, not active, account_id))
    if not active:
        db.execute("DELETE FROM access_sessions WHERE account_id=%s", (account_id,))
    record_event(db, user.id, org["id"], "team.driver_status_changed", account_id, {"active": active})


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
    if not driver_account(db, user, account_id)["active"]:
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
    if data.role not in provisionable_roles(org["kind"]) or (data.driver_id and data.role != Role.DRIVER):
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
