from fastapi import HTTPException

from ..access.identity import digest


def ingest(db, user, message, token, simulated_trip=None):
    device = db.execute("SELECT vehicle_id,simulated FROM gps_devices WHERE id=%s AND token_hash=%s",
                        (message.device_id, digest(token))).fetchone()
    if not device:
        raise HTTPException(403, "Invalid device credential")
    trips = db.execute("""
        SELECT t.shipment_id FROM trips t JOIN shipments s ON s.id=t.shipment_id
        JOIN trip_events start ON start.shipment_id=s.id AND start.kind='started'
        LEFT JOIN trip_events finish ON finish.shipment_id=s.id AND finish.kind='completed'
        WHERE s.vehicle_id=%(vehicle)s AND t.driver_account_id=%(driver)s
        AND t.organization_id=%(org)s AND start.recorded_at <= %(captured)s
        AND %(captured)s <= now() AND (finish.recorded_at IS NULL OR %(captured)s <= finish.recorded_at)
        LIMIT 2 FOR SHARE OF t
    """, {"vehicle": device["vehicle_id"], "driver": user.id, "org": user.organization_id,
          "captured": message.captured_at}).fetchall()
    if len(trips) != 1:
        raise HTTPException(409, "No unique assigned trip at capture time")
    if simulated_trip is not None:
        if not device["simulated"]:
            raise HTTPException(403, "A simulated device is required for this sample")
        if trips[0]["shipment_id"] != simulated_trip:
            raise HTTPException(409, "Device does not match the selected trip")
    values = {**message.gps.model_dump(), "shipment_id": trips[0]["shipment_id"],
              "device_id": message.device_id, "message_id": message.message_id, "captured_at": message.captured_at}
    inserted = db.execute("""
        INSERT INTO gps_messages(device_id,message_id,shipment_id,captured_at,fix,lat,lng,speed_kmh,course_deg)
        VALUES (%(device_id)s,%(message_id)s,%(shipment_id)s,%(captured_at)s,%(fix)s,%(lat)s,%(lng)s,
                %(speed_kmh)s,%(course_deg)s)
        ON CONFLICT DO NOTHING RETURNING message_id
    """, values).fetchone()
    if not inserted:
        previous = db.execute("""SELECT device_id,message_id,shipment_id,captured_at,fix,lat,lng,speed_kmh,course_deg
                                 FROM gps_messages WHERE device_id=%s AND message_id=%s""",
                              (message.device_id, message.message_id)).fetchone()
        if previous != values:
            raise HTTPException(409, "Message ID already used for different data")
    return {"message_id": message.message_id, "duplicate": not inserted}


def position(db, user, shipment_id, *, fleet):
    scope = "organization_id" if fleet else "driver_account_id"
    owner = user.organization_id if fleet else user.id
    row = db.execute(f"""
        SELECT to_jsonb(latest) AS latest, to_jsonb(position) AS position,
               ARRAY(SELECT to_jsonb(r) FROM (
                   SELECT lat,lng,captured_at,course_deg,received_at FROM trip_gps_observations
                   WHERE shipment_id=t.shipment_id ORDER BY captured_at DESC,received_at DESC LIMIT 60
               ) r ORDER BY r.captured_at,r.received_at) AS track
        FROM trips t
        LEFT JOIN LATERAL (
            SELECT m.captured_at,m.fix FROM trip_gps_observations m WHERE m.shipment_id=t.shipment_id
            ORDER BY m.captured_at DESC,m.received_at DESC LIMIT 1
        ) latest ON true
        LEFT JOIN LATERAL (
            SELECT m.lat,m.lng,m.captured_at,m.simulated,m.source,
                   m.captured_at < now() - interval '2 minutes' AS stale
            FROM trip_gps_observations m WHERE m.shipment_id=t.shipment_id AND m.fix
            ORDER BY m.captured_at DESC,m.received_at DESC LIMIT 1
        ) position ON true
        WHERE t.shipment_id=%s AND t.{scope}=%s
    """, (shipment_id, owner)).fetchone()
    if not row:
        raise HTTPException(404, "Trip not found")
    return row


def record_phone_location(db, user, shipment_id, message):
    trip = db.execute("""
        SELECT start.recorded_at <= %(captured)s AND %(captured)s <= clock_timestamp() + interval '5 seconds'
               AND (t.status='started' OR (t.status='completed' AND %(captured)s <= finish.recorded_at)) AS in_window
        FROM trips t LEFT JOIN trip_events start ON start.shipment_id=t.shipment_id AND start.kind='started'
        LEFT JOIN trip_events finish ON finish.shipment_id=t.shipment_id AND finish.kind='completed'
        WHERE t.shipment_id=%(trip)s AND t.driver_account_id=%(driver)s AND t.organization_id=%(org)s FOR SHARE OF t
    """, {"captured": message.captured_at, "trip": shipment_id, "driver": user.id, "org": user.organization_id}).fetchone()
    if not trip:
        raise HTTPException(404, "Trip not found")
    if not trip["in_window"]:
        raise HTTPException(409, "Location outside the active trip")
    values = message.model_dump()
    inserted = db.execute("""
        INSERT INTO phone_locations(shipment_id,message_id,captured_at,lat,lng)
        VALUES (%(shipment_id)s,%(message_id)s,%(captured_at)s,%(lat)s,%(lng)s)
        ON CONFLICT DO NOTHING RETURNING message_id
    """, {**values, "shipment_id": shipment_id}).fetchone()
    if not inserted:
        previous = db.execute("""
            SELECT message_id,captured_at,lat,lng FROM phone_locations WHERE shipment_id=%s AND message_id=%s
        """, (shipment_id, message.message_id)).fetchone()
        if previous != values:
            raise HTTPException(409, "Message ID already used for different data")
