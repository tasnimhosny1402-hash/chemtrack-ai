from fastapi import HTTPException

from ..access.identity import record_event

SUMMARY = """SELECT s.id,s.reference,s.registration_number,s.permit_number,s.origin,
                    w.name_ar AS warehouse_ar,w.name_en AS warehouse_en,
                    w.location_en AS destination_en,w.location_ar AS destination_ar,
                    v.name_ar AS vehicle_ar,v.name_en AS vehicle_en,
                    d.name_ar AS driver_ar,d.name_en AS driver_en,
                    t.status,t.version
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
    if fleet:
        row["received_at"] = db.execute("SELECT received_at FROM shipments WHERE id=%s", (shipment_id,)).fetchone()["received_at"]
    else:
        row["incidents"] = db.execute("""SELECT id,description,status,reported_at FROM trip_incidents
                                         WHERE shipment_id=%s AND reporter_id=%s ORDER BY reported_at DESC,id""",
                                      (shipment_id, user.id)).fetchall()
    row["events"] = db.execute(
        """SELECT kind,checkpoint,latitude,longitude,recorded_at FROM trip_events
                                WHERE shipment_id=%s ORDER BY version""",
        (shipment_id,),
    ).fetchall()
    return row


def log(db, user, shipment_id, version, kind, checkpoint=None, details=None, location=None):
    db.execute(
        """INSERT INTO trip_events(shipment_id,version,kind,checkpoint,actor_id,latitude,longitude)
           VALUES (%s,%s,%s,%s,%s,%s,%s)""",
        (shipment_id, version, kind, checkpoint, user.id,
         location.latitude if location else None, location.longitude if location else None),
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
    valid = db.execute(
        """SELECT 1 FROM carriers c JOIN vehicles v ON v.carrier_id=c.id
                          JOIN drivers d ON d.carrier_id=c.id WHERE c.id=%(carrier_id)s
                          AND v.id=%(vehicle_id)s AND d.id=%(driver_id)s AND v.capacity_kg >= %(quantity_kg)s
                          AND LEAST(v.expires_on,d.expires_on,c.expires_on) >= (now() AT TIME ZONE 'Asia/Muscat')::date
                          FOR SHARE OF v,d""",
        row,
    ).fetchone()
    if not valid:
        raise HTTPException(409, "Registered transport credentials are invalid or expired")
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
    if data.version != trip["version"]:
        previous = db.execute(
            """SELECT kind,checkpoint,latitude,longitude FROM trip_events WHERE shipment_id=%s AND version=%s""",
            (shipment_id, data.version + 1),
        ).fetchone()
        expected = {"kind": data.kind, "checkpoint": data.checkpoint, "latitude": None, "longitude": None}
        if data.location:
            expected.update(data.location.model_dump())
        if previous == expected:
            return
        raise HTTPException(409, "Trip changed. Refresh the trip.")
    required = "assigned" if data.kind == "started" else "started"
    if trip["status"] != required:
        raise HTTPException(409, "Action unavailable for this trip status")
    status = "started" if data.kind == "checkpoint" else data.kind
    version = data.version + 1
    db.execute("UPDATE trips SET status=%s,version=%s WHERE shipment_id=%s", (status, version, shipment_id))
    log(db, user, shipment_id, version, data.kind, data.checkpoint, location=data.location)
