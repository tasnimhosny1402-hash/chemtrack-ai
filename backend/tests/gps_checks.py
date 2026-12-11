from datetime import datetime, timedelta, timezone
from hashlib import sha256
from secrets import token_urlsafe
from uuid import uuid4


def verify_gps(driver, fleet, peer, other, public, shipment, sql):
    token = token_urlsafe(32)
    sql(f"""INSERT INTO gps_devices(id,vehicle_id,token_hash,simulated)
            VALUES ('test','VH-3317',decode('{sha256(token.encode()).hexdigest()}','hex'),true)""")
    gps = "telemetry/gps"
    fleet_view = "transport/fleet/" + shipment["id"] + "/gps"
    driver_view = "transport/trips/" + shipment["id"] + "/gps"
    assert fleet.call("GET", fleet_view) == {"latest": None, "position": None, "track": []}
    other.call("GET", fleet_view, 404)
    peer.call("GET", driver_view, 404)
    public.call("GET", fleet_view, 401)
    first_time = datetime.now(timezone.utc)
    first = {"schema_version": 1, "type": "gps.fix", "device_id": "test", "message_id": str(uuid4()),
             "captured_at": first_time.isoformat(), "gps": {"fix": True, "lat": 24.35, "lng": 56.74}}

    def send(client, data, status, credential=token):
        return client.call("POST", gps, status, data, extra_headers={"X-ChemTrack-Device-Token": credential})

    send(public, first, 401)
    send(fleet, first, 403)
    send(driver, first, 403, "unregistered")
    send(peer, first, 409)
    send(driver, {**first, "captured_at": (first_time - timedelta(days=1)).isoformat()}, 409)
    send(driver, {**first, "gps": {"fix": True, "lat": 24}}, 422)
    send(driver, {**first, "gps": {"fix": False, "lng": 56}}, 422)
    second = {**first, "message_id": str(uuid4()), "captured_at": datetime.now(timezone.utc).isoformat(),
              "gps": {"fix": True, "lat": 24.34, "lng": 56.75}}
    def sample(trip_id, status):
        return driver.call("POST", gps, status, second, extra_headers={
            "X-ChemTrack-Device-Token": token, "X-ChemTrack-Simulated-Trip": trip_id,
        })

    sample(str(uuid4()), 409)
    sql("UPDATE gps_devices SET simulated=false WHERE id='test'")
    sample(shipment["id"], 403)
    sql("UPDATE gps_devices SET simulated=true WHERE id='test'")
    assert sample(shipment["id"], 200)["duplicate"] is False
    assert send(driver, first, 200)["duplicate"] is False
    assert send(driver, second, 200)["duplicate"] is True
    send(driver, {**first, "gps": second["gps"]}, 409)
    lost = {**first, "message_id": str(uuid4()), "gps": {"fix": False},
            "captured_at": datetime.now(timezone.utc).isoformat()}
    send(driver, lost, 200)
    observed = driver.call("GET", driver_view)
    assert observed == fleet.call("GET", fleet_view)
    assert [p["lat"] for p in observed["track"]] == [24.35, 24.34, None]
    assert observed["latest"]["fix"] is False
    assert observed["position"]["lat"] == 24.34 and observed["position"]["simulated"]
    print("Passed: GPS relay authentication, trip scope, retry, delayed fix and signal loss.", flush=True)

    phone = "transport/trips/" + shipment["id"] + "/phone-location"
    fix = {"message_id": str(uuid4()), "lat": 24.36, "lng": 56.75, "captured_at": datetime.now(timezone.utc).isoformat()}
    public.call("POST", phone, 401, fix)
    peer.call("POST", phone, 404, fix)
    fleet.call("POST", phone, 403, fix)
    driver.call("POST", phone, 422, {**fix, "lat": 95})
    driver.call("POST", phone, 409, {**fix, "captured_at": (first_time - timedelta(days=1)).isoformat()})
    driver.call("POST", phone, 409, {**fix, "captured_at": (first_time + timedelta(hours=1)).isoformat()})
    driver.call("POST", phone, 204, fix)
    driver.call("POST", phone, 204, fix)
    driver.call("POST", phone, 409, {**fix, "lng": 56.76})
    second_fix = {**fix, "message_id": str(uuid4()), "lat": 24.37, "captured_at": datetime.now(timezone.utc).isoformat()}
    driver.call("POST", phone, 204, second_fix)
    phone_view = fleet.call("GET", fleet_view)
    assert phone_view == driver.call("GET", driver_view)
    assert phone_view["position"]["source"] == "phone" and not phone_view["position"]["simulated"]
    assert [p["lat"] for p in phone_view["track"]] == [24.36, 24.37]
    print("Passed: foreground phone positions, retry, fleet scope and distinct track.", flush=True)
