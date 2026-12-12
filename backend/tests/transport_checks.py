from datetime import datetime
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

from gps_checks import verify_gps
from incident_checks import verify_incidents


def verify_transport(admin, public, clients, shipment, draft, password, sql):
    fleet, _, org = clients["transport"]
    registry = "admin/fleet-links/TRN-201"
    fleet_path = "transport/fleet/" + shipment["id"]
    trip_path = "transport/trips/" + shipment["id"]

    def account(username, role, organization):
        record = admin.call(
            "POST",
            "admin/accounts",
            201,
            {
                "username": username,
                "password": password,
                "roles": [role],
                "organization_id": organization,
            },
        )
        client = type(public)(public.base)
        client.login(username, password)
        return client, record["id"]

    driver, driver_id = account("trip-driver", "driver", org)
    peer, _ = account("fleet-peer-driver", "driver", org)
    other, _ = account("other-carrier", "transport", clients["driver"][2])
    public.call("GET", "transport/trips", 401)
    summary = "transport/fleet/active-trip"
    public.call("GET", summary, 401)
    driver.call("GET", summary, 403)
    clients["owner"][0].call("GET", "transport/fleet", 403)
    driver.call("GET", "transport/fleet", 403)
    fleet.call("GET", "admin/fleet-links", 403)
    assert fleet.call("GET", "transport/fleet") == []
    fleet.call("POST", fleet_path + "/assign", 404)
    config = {"version": 0, "organization_id": org, "drivers": {}}
    admin.call("PUT", registry, 422, {**config, "drivers": {"DRV-2041": clients["driver"][1]}})
    admin.call("PUT", registry, 204, config)
    fleet.call("POST", fleet_path + "/assign", 409)
    admin.call("PUT", registry, 409, config)
    admin.call("PUT", registry, 204, {**config, "version": 1, "drivers": {"DRV-2041": driver_id}})
    assert fleet.call("GET", fleet_path)["status"] is None
    assert driver.call("GET", "transport/trips") == []
    fleet.call("POST", "transport/fleet/" + draft["id"] + "/assign", 404)
    assert other.call("GET", "reports/fleet")["rows"] == []
    other.call("GET", fleet_path, 404)
    other.call("POST", fleet_path + "/assign", 404)

    # Both requests observe the same assignment even when the first transaction is in flight.
    second = type(public)(public.base)
    second.login("user-transport", password)
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda c: c.call("POST", fleet_path + "/assign", 204), [fleet, second]))
    assert driver.call("GET", "transport/trips")[0]["id"] == shipment["id"]
    assert peer.call("GET", "transport/trips") == []
    peer.call("GET", trip_path, 404)
    peer.call("POST", trip_path + "/events", 404, {"version": 1, "kind": "started"})
    example = {"request_id": str(uuid4()), "description": "Example incident"}
    driver.call("POST", trip_path + "/incidents", 409, example)
    events = trip_path + "/events"
    phone_fix = {"message_id": str(uuid4()), "captured_at": "2026-01-10T00:00:00Z", "lat": 24, "lng": 56}
    driver.call("POST", trip_path + "/phone-location", 409, phone_fix)
    driver.call("POST", events, 409, {"version": 1, "kind": "completed"})
    assert fleet.call("GET", summary) is None
    driver.call("POST", events, 204, {"version": 1, "kind": "started"})
    detail = fleet.call("GET", fleet_path)
    assert fleet.call("GET", summary) == {
        "id": shipment["id"], "registration_number": shipment["registration_number"],
        "status": "started", "last_location_at": None,
        **{key: detail[key] for key in ("origin", "warehouse_ar", "warehouse_en")},
    }
    assert other.call("GET", summary) is None
    driver.call("POST", events, 422, {"version": 2, "kind": "checkpoint"})
    point = {"version": 2, "kind": "checkpoint", "checkpoint": "Sohar",
             "location": {"latitude": 24.35, "longitude": 56.74}}
    for location in ({"latitude": 24}, {"latitude": 91, "longitude": 56}, {"latitude": 24, "longitude": -181}):
        driver.call("POST", events, 422, {**point, "location": location})
    driver.call("POST", events, 422, {"version": 2, "kind": "completed", "location": point["location"]})
    driver.call("POST", events, 204, point)
    driver.call("POST", events, 204, point)
    driver.call("POST", events, 409, {**point, "checkpoint": "Different checkpoint"})
    driver.call("POST", events, 409, {**point, "location": None})
    recorded = fleet.call("GET", fleet_path)["events"][-1]
    assert (recorded["latitude"], recorded["longitude"]) == (24.35, 56.74)
    advisor = "advisor/" + shipment["id"]
    for participant in (driver, fleet):
        assert participant.call("GET", "advisor")["records"][0]["id"] == shipment["id"]
        assert participant.call("POST", advisor, 200, {"question":"assessment"})["state"] == "unsupported"
        participant.call("POST", advisor, 422, {"question":"status", "role":"safety"})
    for outsider in (peer, other):
        outsider.call("POST", advisor, 404, {"question":"status"})
    verify_gps(driver, fleet, peer, other, public, shipment, sql)
    fix = fleet.call("GET", fleet_path + "/gps")["position"]
    assert datetime.fromisoformat(fleet.call("GET", summary)["last_location_at"]) == datetime.fromisoformat(fix["captured_at"])
    verify_incidents(admin, public, clients, driver, peer, shipment, sql)
    staff, staff_id, _ = clients["warehouse"]
    scope = "admin/accounts/" + staff_id + "/warehouse"
    admin.call("PUT", scope, 204, {"previous": None, "warehouse_id": "WH-01"})
    assert staff.call("GET", "warehouse/inbound") == []
    staff.call("POST", "warehouse/inbound/" + shipment["id"] + "/receive", 404)
    admin.call("PUT", scope, 204, {"previous": "WH-01", "warehouse_id": None})
    driver.call("POST", events, 204, {"version": 3, "kind": "completed"})
    assert fleet.call("GET", summary) is None
    driver.call("POST", trip_path + "/phone-location", 409, phone_fix)
    driver.call("POST", events, 409, {**point, "version": 4})
    driver.call("POST", trip_path + "/incidents", 409, example)
    detail = fleet.call("GET", fleet_path)
    assert detail["status"] == "completed" and detail["version"] == 4
    delayed = {**phone_fix, "captured_at": recorded["recorded_at"]}
    driver.call("POST", trip_path + "/phone-location", 204, delayed)
    driver.call("POST", trip_path + "/phone-location", 204, delayed)
    phone_track = fleet.call("GET", fleet_path + "/gps")["track"]
    captured = datetime.fromisoformat(delayed["captured_at"])
    matching = [p for p in phone_track if datetime.fromisoformat(p["captured_at"]) == captured and p["lat"] == delayed["lat"]]
    assert len(matching) == 1 and datetime.fromisoformat(matching[0]["received_at"]) > captured

    assert detail["events"] == driver.call("GET", trip_path)["events"]
    assert [e["kind"] for e in detail["events"]] == ["assigned", "started", "checkpoint", "completed"]
    assert (
        sql(f"SELECT count(*) FROM access_events WHERE target_id='{shipment['id']}' AND action LIKE 'trip.%'")
        == "4"
    )
    print("Passed: fleet and driver scope, assignment, retries, trip progress and audit.", flush=True)
