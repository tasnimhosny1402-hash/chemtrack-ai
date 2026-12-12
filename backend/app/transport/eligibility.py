"""Evaluate the current registry at both assignment and departure, never mid-trip."""
from datetime import datetime

from fastapi import HTTPException

from ..registration.service import MUSCAT


def state(expiry, today, *, present=True):
    if not present or not expiry:
        return "missing"
    return "current" if expiry >= today else "expired"


def check(db, shipment_id, organization_id, *, account_id=None, enforce=False):
    # Fleet edits lock the carrier before changing either link. Re-read links after the lock.
    if enforce:
        db.execute("""SELECT c.id FROM carriers c JOIN shipments s ON s.carrier_id=c.id
                      WHERE s.id=%s FOR SHARE OF c""", (shipment_id,))
    row = db.execute(
        """SELECT s.permit_number,s.material_id,s.quantity_kg,v.capacity_kg,v.expires_on AS vehicle,
                  c.expires_on AS carrier,d.expires_on AS certificate,d.id AS driver_id,a.id AS account_id
           FROM shipments s JOIN carriers c ON c.id=s.carrier_id
           JOIN carrier_links cl ON cl.carrier_id=c.id AND cl.organization_id=%s
           JOIN vehicles v ON v.id=s.vehicle_id AND v.carrier_id=c.id
           JOIN drivers d ON d.id=s.driver_id AND d.carrier_id=c.id
           JOIN driver_links dl ON dl.driver_id=d.id
           JOIN accounts a ON a.id=dl.account_id AND a.organization_id=cl.organization_id AND a.active
           JOIN account_roles r ON r.account_id=a.id AND r.role='driver'
           WHERE s.id=%s""" + (" FOR SHARE OF a,r,v,d,dl,cl,s" if enforce else ""),
        (organization_id, shipment_id),
    ).fetchone()
    if not row or (account_id and row["account_id"] != account_id):
        checks = {"link": "missing"}
    else:
        approval = db.execute(
            """SELECT license_expiry,eligibility_expiry,material_ids,version FROM driver_credentials
               WHERE organization_id=%s AND driver_id=%s AND account_id=%s""" + (" FOR SHARE" if enforce else ""),
            (organization_id, row["driver_id"], row["account_id"]),
        ).fetchone() or {}
        today = datetime.now(MUSCAT).date()
        checks = {key: state(row[key], today) for key in ("vehicle", "carrier", "certificate")}
        checks["license"] = state(approval.get("license_expiry"), today)
        checks["eligibility"] = state(approval.get("eligibility_expiry"), today,
                                      present=row["material_id"] in approval.get("material_ids", []))
        if not row["permit_number"]:
            checks["permit"] = "missing"
        if row["capacity_kg"] < row["quantity_kg"]:
            checks["capacity"] = "insufficient"
    if enforce:
        if any(value != "current" for value in checks.values()):
            raise HTTPException(409, "Review transport credentials before assignment or departure")
        return approval["version"]
    return checks
