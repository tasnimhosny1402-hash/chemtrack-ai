"""Scoped report projections shared by the screen, its totals and the CSV export."""
import csv
from datetime import date, datetime
from io import StringIO
from zoneinfo import ZoneInfo

from fastapi import HTTPException

from ..access.policy import Permission
from ..incidents import environment, service as incidents
from ..receiving.service import INBOUND
from ..registration.customs import SCOPED_SHIPMENTS
from ..transport.service import FLEET_SCOPE

PERMISSIONS = {
    "importer": Permission.REPORT_IMPORTER,
    "fleet": Permission.REPORT_FLEET,
    "warehouse": Permission.REPORT_WAREHOUSE,
    "customs": Permission.REPORT_CUSTOMS,
    "safety": Permission.REPORT_SAFETY,
    "environment": Permission.REPORT_ENVIRONMENT,
}
EXPORTABLE = {"customs", "safety", "environment"}
QUERIES = {
    "importer": """SELECT s.id,coalesce(s.registration_number,s.reference) AS shipment,s.origin,
                   s.status,s.quantity_kg,s.created_at AS event_at FROM shipments s WHERE s.organization_id=%s""",
    "fleet": f"""SELECT s.id,s.registration_number AS shipment,s.origin,coalesce(t.status,'ready') AS status,
                 s.permit_number,s.permit_issued_at AS event_at FROM shipments s
                 LEFT JOIN trips t ON t.shipment_id=s.id LEFT JOIN carrier_links l ON l.carrier_id=s.carrier_id
                 WHERE s.permit_number IS NOT NULL AND {FLEET_SCOPE}""",
    "warehouse": f"""SELECT s.id,s.registration_number AS shipment,s.origin,s.quantity_kg,
                     CASE WHEN s.received_at IS NULL THEN 'awaiting_receipt' ELSE 'received' END AS status,
                     coalesce(s.received_at,completed.recorded_at) AS event_at {INBOUND}
                     JOIN trip_events completed ON completed.shipment_id=s.id AND completed.kind='completed'""",
    "customs": f"""SELECT s.id,s.registration_number AS shipment,s.origin,s.status,s.permit_number,
                   s.submitted_at AS event_at {SCOPED_SHIPMENTS} WHERE s.registration_number IS NOT NULL""",
    "safety": f"""SELECT i.id,s.registration_number AS shipment,s.origin,i.status,i.reported_at AS event_at,
                  i.description,i.note AS decision_reason {incidents.SCOPED}""",
    "environment": f"""SELECT i.id,s.registration_number AS shipment,s.origin,
                       coalesce(ea.outcome,'awaiting_assessment') AS status,i.reviewed_at AS event_at,
                       i.note AS escalation_reason,ea.findings,ea.recorded_at AS assessed_at
                       {environment.SCOPED} LEFT JOIN environmental_assessments ea ON ea.incident_id=i.id
                       WHERE i.status='escalated'""",
}
PAGE_SIZE = 25
OMAN = ZoneInfo("Asia/Muscat")


def scope(kind, user, *, export=False):
    if PERMISSIONS[kind] not in user.permissions or (export and kind not in EXPORTABLE):
        raise HTTPException(403, "Report permission required")
    return user.id if kind in {"customs", "warehouse"} else user.organization_id


def filtered(kind, scope_id, shipment: str, start: date | None, end: date | None):
    if start and end and start > end:
        raise HTTPException(422, "End date must be on or after start date")
    clauses, params = [], [scope_id]
    if shipment.strip():
        clauses.append("strpos(lower(shipment),lower(%s))>0")
        params.append(shipment.strip())
    if start:
        clauses.append("(event_at AT TIME ZONE 'Asia/Muscat')::date >= %s")
        params.append(start)
    if end:
        clauses.append("(event_at AT TIME ZONE 'Asia/Muscat')::date <= %s")
        params.append(end)
    query = f"SELECT * FROM ({QUERIES[kind]}) AS scoped"
    if clauses:
        query += " WHERE " + " AND ".join(clauses)
    return query, params


def page(db, query, params, number):
    # One snapshot keeps the status counts and rows consistent during concurrent workflow changes.
    return db.execute(f"""WITH filtered AS ({query}), counts AS (
                             SELECT status,count(*) AS n FROM filtered GROUP BY status
                         ), items AS (
                             SELECT * FROM filtered ORDER BY event_at DESC,id LIMIT %s OFFSET %s
                         ) SELECT coalesce((SELECT jsonb_object_agg(status,n) FROM counts),'{{}}') AS counts,
                             coalesce((SELECT jsonb_agg(to_jsonb(items) ORDER BY event_at DESC,id) FROM items),'[]') AS rows,
                             %s::int AS page_size""", [*params, PAGE_SIZE, (number-1)*PAGE_SIZE, PAGE_SIZE]).fetchone()


def csv_value(value):
    if isinstance(value, datetime):
        return value.astimezone(OMAN).isoformat(timespec="seconds")
    if isinstance(value, str) and (value.startswith(("\t", "\r", "\n")) or value.lstrip().startswith(("=", "+", "-", "@"))):
        return "'" + value
    return value


def export_csv(db, query, params):
    with db.cursor(name="report_export") as cur:
        cur.execute(query + " ORDER BY event_at DESC,id", params)
        columns = [field.name for field in cur.description]
        output = StringIO(newline="")
        writer = csv.writer(output)
        writer.writerow(columns)
        yield "\ufeff" + output.getvalue()
        while rows := cur.fetchmany(250):
            output.seek(0)
            output.truncate()
            writer.writerows([csv_value(row[col]) for col in columns] for row in rows)
            yield output.getvalue()
