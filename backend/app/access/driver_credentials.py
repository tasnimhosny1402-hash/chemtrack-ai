"""Only the carrier's team manager can read or attest a linked driver's private data."""
from datetime import date
from typing import Annotated

from fastapi import HTTPException
from pydantic import Field, StringConstraints

from . import team
from .identity import Input, record_event


class Approval(Input):
    driver_id: str
    version: Annotated[int, Field(ge=0)]
    license_number: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64,
                                                      pattern=r"^[^\p{C}]+$")]
    license_expiry: date
    eligibility_expiry: date
    material_ids: Annotated[list[str], Field(max_length=500)]


def profile(db, user, account_id):
    org, _, _ = team.context(db, user)
    if org["kind"] != "carrier":
        raise HTTPException(403, "Carrier manager required")
    row = db.execute(
        """SELECT d.id AS driver_id,d.name_en,d.name_ar,d.certificate,d.expires_on AS certificate_expiry,
                  p.license_number,p.license_expiry,p.eligibility_expiry,p.approved_at,
                  COALESCE(p.material_ids,'{}') AS material_ids,COALESCE(p.version,0) AS version
           FROM accounts a JOIN driver_links l ON l.account_id=a.id
           JOIN drivers d ON d.id=l.driver_id JOIN carriers c ON c.id=d.carrier_id
           JOIN carrier_links cl ON cl.carrier_id=c.id AND cl.organization_id=a.organization_id
           LEFT JOIN driver_credentials p ON p.driver_id=d.id AND p.organization_id=a.organization_id
               AND p.account_id=a.id
           WHERE a.id=%s AND a.organization_id=%s AND """ + team.DRIVER_ACCOUNT + " FOR SHARE OF a,c,d,l,cl",
        (account_id, org["id"]),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Linked driver not found")
    row["materials"] = db.execute("SELECT id,name_ar,name_en FROM materials ORDER BY id").fetchall()
    return row


def approve(db, user, account_id, data):
    row = profile(db, user, account_id)
    if row["driver_id"] != data.driver_id or row["version"] != data.version:
        raise HTTPException(409, "Driver changed. Reload the record.")
    allowed = {item["id"] for item in row["materials"]}
    if len(set(data.material_ids) & allowed) != len(data.material_ids):
        raise HTTPException(422, "Choose distinct registered materials")
    # A blank selection explicitly revokes all material eligibility.
    result = db.execute(
        """INSERT INTO driver_credentials (organization_id,driver_id,account_id,license_number,
                  license_expiry,eligibility_expiry,material_ids,approved_by)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
           ON CONFLICT (organization_id,driver_id,account_id) DO UPDATE SET
                license_number=excluded.license_number,license_expiry=excluded.license_expiry,
                eligibility_expiry=excluded.eligibility_expiry,material_ids=excluded.material_ids,
                approved_by=excluded.approved_by,approved_at=now(),version=driver_credentials.version+1
           WHERE driver_credentials.version=%s RETURNING version""",
        (user.organization_id, data.driver_id, account_id, data.license_number, data.license_expiry,
         data.eligibility_expiry, data.material_ids, user.id, data.version),
    ).fetchone()
    if not result:
        raise HTTPException(409, "Driver changed. Reload the record.")
    record_event(db, user.id, user.organization_id, "team.driver_credentials_approved", account_id,
                 {**data.model_dump(mode="json", exclude={"license_number"}), **result})
