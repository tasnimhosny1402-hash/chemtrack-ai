from fastapi import HTTPException
from psycopg.errors import UniqueViolation

from ..access.identity import record_event


def directory(db):
    return {
        "carriers": db.execute("""SELECT c.id,c.name_ar,c.name_en,l.organization_id,COALESCE(l.version,0) AS version
            FROM carriers c LEFT JOIN carrier_links l ON l.carrier_id=c.id ORDER BY c.id""").fetchall(),
        "drivers": db.execute("""SELECT d.id,d.carrier_id,d.name_ar,d.name_en,l.account_id
            FROM drivers d LEFT JOIN driver_links l ON l.driver_id=d.id ORDER BY d.id""").fetchall(),
    }


def configure(db, actor, carrier_id, data):
    if not db.execute("SELECT id FROM carriers WHERE id=%s FOR UPDATE", (carrier_id,)).fetchone():
        raise HTTPException(404, "Carrier not found")
    previous = db.execute("SELECT * FROM carrier_links WHERE carrier_id=%s", (carrier_id,)).fetchone()
    if data.version != (previous["version"] if previous else 0):
        raise HTTPException(409, "Fleet links changed. Reload the page.")
    if (
        data.organization_id
        and not db.execute(
            "SELECT id FROM organizations WHERE id=%s AND kind='carrier'", (data.organization_id,)
        ).fetchone()
    ):
        raise HTTPException(422, "Choose a carrier organization")
    if len(set(data.drivers.values())) != len(data.drivers):
        raise HTTPException(422, "Each driver needs a distinct account")
    for driver_id, account_id in sorted(data.drivers.items()):
        if not db.execute(
            """SELECT a.id FROM drivers d JOIN accounts a ON a.id=%s AND a.active
               JOIN account_roles r ON r.account_id=a.id AND r.role='driver'
               WHERE d.id=%s AND d.carrier_id=%s AND a.organization_id=%s FOR SHARE OF a,r,d""",
            (account_id, driver_id, carrier_id, data.organization_id),
        ).fetchone():
            raise HTTPException(422, "Choose a driver account from the linked carrier organization")
    try:
        db.execute(
            """INSERT INTO carrier_links VALUES (%s,%s,1) ON CONFLICT (carrier_id) DO UPDATE
                      SET organization_id=excluded.organization_id,version=carrier_links.version+1""",
            (carrier_id, data.organization_id),
        )
        db.execute(
            "DELETE FROM driver_links USING drivers d WHERE driver_id=d.id AND d.carrier_id=%s", (carrier_id,)
        )
        for driver_id, account_id in data.drivers.items():
            db.execute("INSERT INTO driver_links VALUES (%s,%s)", (driver_id, account_id))
    except UniqueViolation:
        raise HTTPException(
            409, "Organization or account already linked to another registry record"
        ) from None
    target = data.organization_id or (previous and previous["organization_id"]) or actor.organization_id
    record_event(
        db,
        actor.id,
        actor.organization_id,
        "fleet.links_updated",
        target,
        {"carrier_id": carrier_id, **data.model_dump(mode="json")},
    )
