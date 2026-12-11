from fastapi import HTTPException

from ..access.identity import record_event
from .environment import ASSESSMENT, ASSESSMENT_JOIN

# The pilot routes a report by its registered shipment origin.
SCOPED = """FROM trip_incidents i JOIN shipments s ON s.id=i.shipment_id
            JOIN response_areas area ON area.origin=s.origin AND area.kind='safety' AND area.organization_id=%s"""
SUMMARY = "i.id,s.registration_number,s.origin,i.status,i.reported_at"


def report(db, user, shipment_id, data):
    trip = db.execute("""SELECT status FROM trips WHERE shipment_id=%s AND driver_account_id=%s
                         FOR UPDATE""", (shipment_id, user.id)).fetchone()
    if not trip:
        raise HTTPException(404, "Trip not found")
    previous = db.execute("""SELECT id,description FROM trip_incidents
                             WHERE shipment_id=%s AND reporter_id=%s AND request_id=%s""",
                          (shipment_id, user.id, data.request_id)).fetchone()
    if previous:
        if previous["description"] != data.description:
            raise HTTPException(409, "Report request already used")
        return {"id": previous["id"]}
    if trip["status"] != "started":
        raise HTTPException(409, "The trip must be in progress")
    row = db.execute("""INSERT INTO trip_incidents(shipment_id,reporter_id,request_id,description)
                        VALUES (%s,%s,%s,%s) RETURNING id""",
                     (shipment_id, user.id, data.request_id, data.description)).fetchone()
    record_event(db, user.id, user.organization_id, "incident.reported", row["id"], {"shipment_id": str(shipment_id)})
    return row


def queue(db, user):
    return db.execute(f"SELECT {SUMMARY} {SCOPED} ORDER BY (i.status='open') DESC,i.reported_at DESC,i.id",
                      (user.organization_id,)).fetchall()


def detail(db, user, incident_id):
    row = db.execute(f"""SELECT {SUMMARY},i.description,i.reviewed_at,i.note,reporter.username AS reporter,
                                reviewer.username AS reviewer, sheet.id AS sheet_id, sheet.version AS sheet_version,
                                material.name_en AS material_en, material.name_ar AS material_ar,{ASSESSMENT} {SCOPED} {ASSESSMENT_JOIN}
                         JOIN materials material ON material.id=s.material_id
                         LEFT JOIN LATERAL (
                             SELECT id,version FROM material_safety_sheets WHERE material_id=s.material_id
                             ORDER BY revision DESC LIMIT 1
                         ) sheet ON true
                         JOIN accounts reporter ON reporter.id=i.reporter_id
                         LEFT JOIN accounts reviewer ON reviewer.id=i.reviewer_id WHERE i.id=%s""",
                     (user.organization_id, incident_id)).fetchone()
    if not row:
        raise HTTPException(404, "Incident not found")
    return row


def safety_sheet(db, user, incident_id, sheet_id):
    row = db.execute(f"""SELECT s.registration_number, m.id AS material_id, m.name_en, m.name_ar, m.un_number,
                                sheet.version, sheet.publisher, sheet.training, sheet.sections {SCOPED}
                         JOIN materials m ON m.id=s.material_id
                         JOIN material_safety_sheets sheet ON sheet.material_id=m.id
                         WHERE i.id=%s AND sheet.id=%s""",
                     (user.organization_id, incident_id, sheet_id)).fetchone()
    if not row:
        raise HTTPException(404, "Safety data sheet not found")
    return row


def review(db, user, incident_id, data):
    row = db.execute(f"""SELECT i.status,i.note,i.reviewer_id {SCOPED}
                         WHERE i.id=%s FOR SHARE OF area FOR UPDATE OF i""",
                     (user.organization_id, incident_id)).fetchone()
    if not row:
        raise HTTPException(404, "Incident not found")
    if row["status"] != "open":
        if (row["status"], row["note"], row["reviewer_id"]) == (data.status, data.note, user.id):
            return
        raise HTTPException(409, "This report already has a decision")
    db.execute("""UPDATE trip_incidents SET status=%s,note=%s,reviewer_id=%s,reviewed_at=now() WHERE id=%s""",
               (data.status, data.note, user.id, incident_id))
    record_event(db, user.id, user.organization_id, "incident." + data.status, incident_id)
