from fastapi import HTTPException

from ..access.identity import record_event

SCOPED = """FROM trip_incidents i JOIN shipments s ON s.id=i.shipment_id
            JOIN response_areas area ON area.origin=s.origin AND area.kind='environment'
                                    AND area.organization_id=%s"""
SUMMARY = "i.id,s.registration_number,s.origin,i.reviewed_at AS escalated_at"
ASSESSMENT_JOIN = """LEFT JOIN environmental_assessments ea ON ea.incident_id=i.id
                     LEFT JOIN accounts assessor ON assessor.id=ea.reviewer_id"""
ASSESSMENT = """CASE WHEN ea.incident_id IS NOT NULL THEN jsonb_build_object(
                    'outcome',ea.outcome,'findings',ea.findings,'recorded_at',ea.recorded_at,
                    'reviewer',assessor.username) END AS assessment"""


def queue(db, user):
    return db.execute(f"""SELECT {SUMMARY},ea.incident_id IS NOT NULL AS assessed {SCOPED}
                          LEFT JOIN environmental_assessments ea ON ea.incident_id=i.id
                          WHERE i.status='escalated'
                          ORDER BY (ea.incident_id IS NOT NULL),i.reviewed_at,i.id""",
                      (user.organization_id,)).fetchall()


def detail(db, user, incident_id):
    row = db.execute(f"""SELECT {SUMMARY},i.description,i.note AS escalation_reason,{ASSESSMENT}
                         {SCOPED} {ASSESSMENT_JOIN} WHERE i.status='escalated' AND i.id=%s""",
                     (user.organization_id, incident_id)).fetchone()
    if not row:
        raise HTTPException(404, "Environmental case not found")
    return row


def assess(db, user, incident_id, data):
    incident = db.execute(f"""SELECT i.id {SCOPED} WHERE i.status='escalated' AND i.id=%s
                              FOR UPDATE OF i FOR SHARE OF area""", (user.organization_id, incident_id)).fetchone()
    if not incident:
        raise HTTPException(404, "Environmental case not found")
    previous = db.execute("""SELECT reviewer_id,outcome,findings FROM environmental_assessments
                             WHERE incident_id=%s""", (incident_id,)).fetchone()
    if previous:
        if (previous["reviewer_id"], previous["outcome"], previous["findings"]) == (user.id, data.outcome, data.findings):
            return
        raise HTTPException(409, "An assessment has already been recorded")
    db.execute("""INSERT INTO environmental_assessments(incident_id,reviewer_id,organization_id,outcome,findings)
                  VALUES (%s,%s,%s,%s,%s)""", (incident_id, user.id, user.organization_id, data.outcome, data.findings))
    record_event(db, user.id, user.organization_id, "incident.environment_assessed", incident_id, {"outcome": data.outcome})
