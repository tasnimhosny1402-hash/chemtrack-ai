from fastapi import HTTPException
from psycopg.types.json import Jsonb

from ..access.identity import record_event
from . import eligibility

SUMMARY = """SELECT s.id,s.reference,s.registration_number,s.permit_number,s.origin,
                    w.name_ar AS warehouse_ar,w.name_en AS warehouse_en,
                    w.location_en AS destination_en,w.location_ar AS destination_ar,
                    v.name_ar AS vehicle_ar,v.name_en AS vehicle_en,
                    d.name_ar AS driver_ar,d.name_en AS driver_en,
                    t.status,t.version, EXISTS (SELECT 1 FROM trip_events stop
                        WHERE stop.shipment_id=t.shipment_id AND stop.version=t.version AND stop.kind='stopped') AS stopped
             FROM shipments s
             JOIN warehouses w ON w.id=s.warehouse_id
             JOIN vehicles v ON v.id=s.vehicle_id
             JOIN drivers d ON d.id=s.driver_id
             LEFT JOIN trips t ON t.shipment_id=s.id
             LEFT JOIN carrier_links l ON l.carrier_id=s.carrier_id
             WHERE s.permit_number IS NOT NULL AND """
FLEET_SCOPE = "COALESCE(t.organization_id,l.organization_id)=%s"
DRIVER_SCOPE = "t.driver_account_id=%s"


def active_trip(db, user):
    return db.execute(
        """SELECT t.shipment_id AS id, s.registration_number, t.status, s.origin,
                  w.name_ar AS warehouse_ar, w.name_en AS warehouse_en,
                  (SELECT max(p.captured_at) FROM trip_gps_observations p
                   WHERE p.shipment_id=t.shipment_id AND p.fix AND NOT p.simulated) AS last_location_at
           FROM trips t JOIN shipments s ON s.id=t.shipment_id
           JOIN warehouses w ON w.id=s.warehouse_id
           JOIN trip_events e ON e.shipment_id=t.shipment_id AND e.kind='started'
           WHERE t.organization_id=%s AND t.status='started'
           ORDER BY e.recorded_at DESC, t.shipment_id LIMIT 1""",
        (user.organization_id,),
    ).fetchone()


def records(db, user, *, fleet, shipment_id=None):
    query = SUMMARY + (FLEET_SCOPE if fleet else DRIVER_SCOPE)
    scope = user.organization_id if fleet else user.id
    if shipment_id is None:
        return db.execute(query + " ORDER BY s.submitted_at DESC,s.id", (scope,)).fetchall()
    row = db.execute(query + " AND s.id=%s", (scope, shipment_id)).fetchone()
    if not row:
        raise HTTPException(404, "Trip not found")
    permit = db.execute(
        "SELECT received_at, approved_route FROM shipments WHERE id=%s", (shipment_id,),
    ).fetchone()
    row["approved_route"] = permit["approved_route"]
    if fleet:
        row["received_at"] = permit["received_at"]
    else:
        row["incidents"] = db.execute("""SELECT id,description,status,reported_at FROM trip_incidents
                                         WHERE shipment_id=%s AND reporter_id=%s ORDER BY reported_at DESC,id""",
                                      (shipment_id, user.id)).fetchall()
    if row["status"] in (None, "assigned"):
        assigned = db.execute(
            """SELECT t.driver_account_id, m.name_ar, m.name_en FROM shipments s
               JOIN materials m ON m.id=s.material_id LEFT JOIN trips t ON t.shipment_id=s.id
               WHERE s.id=%s""", (shipment_id,),
        ).fetchone()
        row["material_ar"] = assigned["name_ar"]
        row["material_en"] = assigned["name_en"]
        row["checks"] = eligibility.check(db, shipment_id, user.organization_id,
                                          account_id=assigned["driver_account_id"])
    # A resume is the next version after its stop. Return one history item per interval.
    row["events"] = db.execute(
        """SELECT e.kind,e.checkpoint,e.latitude,e.longitude,e.checklist,e.recorded_at,
                  e.stop_reason,r.recorded_at AS resumed_at,
                  CASE WHEN e.kind='stopped' THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM
                      (COALESCE(r.recorded_at,statement_timestamp())-e.recorded_at))))::bigint END AS duration_seconds
           FROM trip_events e LEFT JOIN trip_events r ON e.kind='stopped' AND r.kind='resumed'
                AND r.shipment_id=e.shipment_id AND r.version=e.version+1
           WHERE e.shipment_id=%s AND e.kind<>'resumed' ORDER BY e.version""",
        (shipment_id,),
    ).fetchall()
    return row


def log(db, user, shipment_id, version, kind, checkpoint=None, details=None, location=None):
    db.execute(
        """INSERT INTO trip_events(shipment_id,version,kind,checkpoint,actor_id,latitude,longitude,
                                   checklist,stop_reason,recorded_at)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,clock_timestamp())""",
        (shipment_id, version, kind, checkpoint, user.id,
         location.latitude if location else None, location.longitude if location else None,
         Jsonb(details["checklist"]) if details and "checklist" in details else None,
         (details or {}).get("stop_reason")),
    )
    record_event(
        db,
        user.id,
        user.organization_id,
        "trip." + kind,
        shipment_id,
        {"version": version, "checkpoint": checkpoint, **(details or {})},
    )


def dispatch(db, user, shipment_id):
    # The shipment lock serializes first dispatch and its retries, including pre-existing permits.
    row = db.execute(
        """SELECT s.carrier_id,s.driver_id,s.vehicle_id,s.quantity_kg FROM shipments s
                        WHERE s.id=%s AND s.permit_number IS NOT NULL FOR UPDATE""",
        (shipment_id,),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Shipment not found")
    trip = db.execute("SELECT organization_id FROM trips WHERE shipment_id=%s", (shipment_id,)).fetchone()
    if trip:
        if trip["organization_id"] != user.organization_id:
            raise HTTPException(404, "Shipment not found")
        return
    # Lock the registry carrier before reading links so an administrator's update cannot split the mapping.
    db.execute("SELECT id FROM carriers WHERE id=%s FOR SHARE", (row["carrier_id"],))
    if not db.execute(
        "SELECT 1 FROM carrier_links WHERE carrier_id=%s AND organization_id=%s",
        (row["carrier_id"], user.organization_id),
    ).fetchone():
        raise HTTPException(404, "Shipment not found")
    driver = db.execute(
        """SELECT a.id FROM driver_links l JOIN accounts a ON a.id=l.account_id AND a.active
                           JOIN account_roles r ON r.account_id=a.id AND r.role='driver'
                           WHERE l.driver_id=%s AND a.organization_id=%s FOR SHARE OF a,r""",
        (row["driver_id"], user.organization_id),
    ).fetchone()
    if not driver:
        raise HTTPException(409, "Driver account must be linked before assignment")
    revision = eligibility.check(db, shipment_id, user.organization_id, account_id=driver["id"], enforce=True)
    db.execute(
        """INSERT INTO trips(shipment_id,organization_id,driver_account_id,status)
                  VALUES (%s,%s,%s,'assigned')""",
        (shipment_id, user.organization_id, driver["id"]),
    )
    log(
        db,
        user,
        shipment_id,
        1,
        "assigned",
        details={
            "driver_account_id": str(driver["id"]),
            "credential_version": revision,
            "driver_id": row["driver_id"],
            "carrier_id": row["carrier_id"],
            "vehicle_id": row["vehicle_id"],
        },
    )


def progress(db, user, shipment_id, data):
    trip = db.execute(
        "SELECT status,version FROM trips WHERE shipment_id=%s AND driver_account_id=%s FOR UPDATE",
        (shipment_id, user.id),
    ).fetchone()
    if not trip:
        raise HTTPException(404, "Trip not found")
    checklist = data.checklist.model_dump() if data.checklist else None
    if data.version != trip["version"]:
        previous = db.execute(
            """SELECT kind,checkpoint,latitude,longitude,checklist,stop_reason FROM trip_events WHERE shipment_id=%s AND version=%s""",
            (shipment_id, data.version + 1),
        ).fetchone()
        expected = {"kind": data.kind, "checkpoint": data.checkpoint, "latitude": None, "longitude": None,
                    "checklist": checklist, "stop_reason": data.stop_reason}
        if data.location:
            expected.update(data.location.model_dump())
        if previous == expected:
            return
        raise HTTPException(409, "Trip changed. Refresh the trip.")
    required = "assigned" if data.kind == "started" else "started"
    if trip["status"] != required:
        raise HTTPException(409, "Action unavailable for this trip status")
    # Other progress events cannot split a stop/resume pair. GPS and incidents
    # have independent records and remain available during a stop.
    if required == "started":
        latest = db.execute(
            "SELECT kind FROM trip_events WHERE shipment_id=%s AND version=%s",
            (shipment_id, trip["version"]),
        ).fetchone()
        if (latest["kind"] == "stopped") != (data.kind == "resumed"):
            raise HTTPException(409, "Stop state changed. Refresh the trip.")
    details = {}
    if data.kind == "stopped":
        details["stop_reason"] = data.stop_reason
    if data.kind == "started":
        details["checklist"] = checklist
        details["credential_version"] = eligibility.check(
            db, shipment_id, user.organization_id, account_id=user.id, enforce=True,
        )
    status = "completed" if data.kind == "completed" else "started"
    version = data.version + 1
    db.execute("UPDATE trips SET status=%s,version=%s WHERE shipment_id=%s", (status, version, shipment_id))
    log(db, user, shipment_id, version, data.kind, data.checkpoint, details=details, location=data.location)
