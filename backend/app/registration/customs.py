from fastapi import HTTPException
from psycopg.types.json import Jsonb

from ..access.identity import record_event

# All routes resolve scope using current assignments, including sessions created before a change.
SCOPED_SHIPMENTS = """FROM shipments s
            JOIN customs_jurisdictions j ON j.origin=s.origin AND j.account_id=%s
            JOIN accounts a ON a.id=j.account_id AND a.active"""


def approved_shipments(db, user):
    return db.execute(
        f"""SELECT s.id, s.version, s.registration_number, s.origin, o.name AS importer,
                   s.permit_number, s.permit_issued_at, s.approved_route,
                   w.location_en AS destination_en, w.location_ar AS destination_ar
            {SCOPED_SHIPMENTS} JOIN organizations o ON o.id=s.organization_id
            JOIN warehouses w ON w.id=s.warehouse_id
            WHERE s.status='customs_approved'
            ORDER BY (s.permit_number IS NOT NULL), s.submitted_at DESC, s.id""",
        (user.id,),
    ).fetchall()


def issue_permit(db, user, shipment_id, version, approved_route):
    row = db.execute(
        f"""SELECT s.version, s.registration_number, s.origin, s.permit_number, s.permit_issued_at, s.approved_route
            {SCOPED_SHIPMENTS} WHERE s.id=%s AND s.status='customs_approved'
            FOR SHARE OF a,j FOR UPDATE OF s""",
        (user.id, shipment_id),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Approved shipment not found")
    if row["permit_number"] and version in (row["version"], row["version"] - 1):
        if row["approved_route"] != approved_route:
            raise HTTPException(409, "Permit already issued with different route details.")
        return {key: row[key] for key in ("version", "permit_number", "permit_issued_at", "approved_route")}
    if row["version"] != version:
        raise HTTPException(409, "Shipment changed. Refresh the permits list.")
    number = "CTP-" + row["registration_number"].removeprefix("CT-")
    permit = db.execute(
        """UPDATE shipments SET permit_number=%s, permit_issued_at=now(), permit_issued_by=%s,
                  approved_route=%s, version=version+1 WHERE id=%s
           RETURNING version, permit_number, permit_issued_at, approved_route""",
        (number, user.id, Jsonb(approved_route) if approved_route else None, shipment_id),
    ).fetchone()
    record_event(
        db, user.id, user.organization_id, "shipment.permit_issued", shipment_id,
        {"permit_number": number, "registration_number": row["registration_number"],
         "origin": row["origin"], "approved_version": version, "approved_route": approved_route},
    )
    return permit
