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
        client.login(username, password, role)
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

    path = f"team/drivers/{driver_id}/credentials"
    for blocked in (admin, driver, fleet):
        blocked.call("GET", path, 403)
    for name, company in (("credential-manager", org), ("foreign-manager", clients["driver"][2])):
        admin.call("POST", "admin/accounts", 201, {
            "username": name, "organization_id": company, "roles": ["transport"],
            "password": password, "team_manager": True,
        })
    manager = type(public)(public.base)
    manager.login("credential-manager", password, "transport")
    foreign = type(public)(public.base)
    foreign.login("foreign-manager", password, "transport")
    foreign.call("GET", path, 404)
    data = {"driver_id": "DRV-2041", "version": 0, "license_number": "TEST-PRIVATE",
            "license_expiry": "2099-01-01", "eligibility_expiry": "2099-01-01", "material_ids": ["CHM-008"]}
    assert manager.call("GET", path)["version"] == 0
    foreign.call("PUT", path, 404, data)
    driver.call("PUT", path, 403, data)
    for invalid in (["bad"], ["CHM-001", "CHM-001"]):
        manager.call("PUT", path, 422, {**data, "material_ids": invalid})
    fleet.call("POST", fleet_path + "/assign", 409)

    def attest(**override):
        manager.call("PUT", path, 204, {**data, **override})
        data["version"] += 1

    today = sql("SELECT (now() AT TIME ZONE 'Asia/Muscat')::date")
    attest(license_expiry=today, eligibility_expiry=today)
    assert all(v == "current" for v in fleet.call("GET", fleet_path)["checks"].values())
    attest(license_expiry="2020-01-01")
    manager.call("PUT", path, 409, {**data, "version": 0})
    assert fleet.call("GET", fleet_path)["checks"]["license"] == "expired"
    fleet.call("POST", fleet_path + "/assign", 409)
    attest(material_ids=["CHM-002"])
    fleet.call("POST", fleet_path + "/assign", 409)
    attest()
    inspection = clients["traffic"][0].call("POST", "traffic/verify", 200, {"key": shipment["registration_number"]})
    assert inspection["approved_route"]["description"] == "Pilot route 12"
    assert inspection["documents"]["license"]["state"] == "current"
    assert inspection["documents"]["eligibility"]["state"] == "current"
    assert "TEST-PRIVATE" not in str(inspection) + str(fleet.call("GET", fleet_path))
    assert "TEST-PRIVATE" not in sql("SELECT details FROM access_events WHERE action='team.driver_credentials_approved'")
    # Both requests observe the same assignment even when the first transaction is in flight.
    second = type(public)(public.base)
    second.login("user-transport", password, "transport")
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda c: c.call("POST", fleet_path + "/assign", 204), [fleet, second]))
    assert driver.call("GET", "transport/trips")[0]["id"] == shipment["id"]
    route = driver.call("GET", trip_path)["approved_route"]
    assert route == inspection["approved_route"] and route["checkpoints"] == ["Gate 1", "نقطة 2"]
    assert fleet.call("GET", fleet_path)["approved_route"] == route
    assert peer.call("GET", "transport/trips") == []
    peer.call("GET", trip_path, 404)
    checks = {"rested": True, "vehicle_checked": True, "load_secured": True, "documents_match": True}
    start = {"version": 1, "kind": "started", "checklist": checks}
    peer.call("POST", trip_path + "/events", 404, start)
    example = {"request_id": str(uuid4()), "description": "Example incident"}
    driver.call("POST", trip_path + "/incidents", 409, example)
    events = trip_path + "/events"
    phone_fix = {"message_id": str(uuid4()), "captured_at": "2026-01-10T00:00:00Z", "lat": 24, "lng": 56}
    driver.call("POST", events, 409, {"kind": "stopped", "version": 1, "stop_reason": "Rest"})
    driver.call("POST", trip_path + "/phone-location", 409, phone_fix)
    driver.call("POST", events, 409, {"version": 1, "kind": "completed"})
    assert fleet.call("GET", summary) is None
    fleet.call("POST", events, 403, start)
    driver.call("POST", events, 422, {"version": 1, "kind": "started"})
    for bad in (None, {}, {**checks, "extra": True}, {**checks, "rested": 1}, {**checks, "rested": "true"},
                *({**checks, key: False} for key in checks)):
        driver.call("POST", events, 422, {**start, "checklist": bad})
    assert driver.call("GET", trip_path)["version"] == 1
    for change in ({"eligibility_expiry":"2020-01-01"}, {"license_expiry":"2020-01-01"}, {"material_ids":[]}):
        attest(**change)
        driver.call("POST", events, 409, start)
        assert driver.call("GET", trip_path)["version"] == 1
    attest()
    expiry = sql("SELECT expires_on FROM vehicles WHERE id=(SELECT vehicle_id FROM shipments WHERE id='" + shipment["id"] + "')")
    vehicle = " WHERE id=(SELECT vehicle_id FROM shipments WHERE id='" + shipment["id"] + "')"
    sql("UPDATE vehicles SET expires_on=CURRENT_DATE-1" + vehicle)
    driver.call("POST", events, 409, start)
    sql(f"UPDATE vehicles SET expires_on='{expiry}'" + vehicle)
    assert len(fleet.call("GET", fleet_path)["events"]) == 1
    driver.call("POST", events, 204, start)
    driver.call("POST", events, 204, start)  # Response lost, retry from the same client version.
    driver.call("POST", events, 422, {**start, "version": 2, "kind": "completed"})
    driver.call("POST", events, 422, {**start, "version": 2, "kind": "checkpoint", "checkpoint": "Sohar"})
    history = driver.call("GET", trip_path)["events"]
    assert [e["checklist"] for e in history] == [None, checks]
    assert history == fleet.call("GET", fleet_path)["events"]
    assert sql(f"""SELECT count(*) FROM access_events WHERE action='trip.started'
                   AND actor_id='{driver_id}' AND target_id='{shipment["id"]}'
                   AND details->'checklist'->>'rested'='true'""") == "1"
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
    stop = {"kind": "stopped", "version": 3, "stop_reason": "  استراحة  "}
    resume = {"kind": "resumed", "version": 4}
    for reason in (None, "  ", "x" * 161, "two\nlines"):
        driver.call("POST", events, 422, {**stop, "stop_reason": reason})
    for extra in ({"duration_seconds": 60}, {"location": point["location"]}, {"checkpoint": "test"}):
        driver.call("POST", events, 422, {**stop, **extra})
    driver.call("POST", events, 422, {**resume, "stop_reason": "invalid"})
    driver.call("POST", events, 409, {**resume, "version": 3})
    peer.call("POST", events, 404, stop)
    fleet.call("POST", events, 403, stop)
    retry = type(public)(public.base)
    retry.login("trip-driver", password, "driver")
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda client: client.call("POST", events, 204, stop), [driver, retry]))
    driver.call("POST", events, 409, {**stop, "stop_reason": "different"})
    driver.call("POST", events, 409, {**stop, "version": 4})
    driver.call("POST", events, 409, {**point, "version": 4})
    driver.call("POST", events, 409, {"kind": "completed", "version": 4})
    assert driver.call("GET", "transport/trips")[0]["stopped"]
    assert next(row for row in fleet.call("GET", "transport/fleet") if row["id"] == shipment["id"])["stopped"]
    active = fleet.call("GET", fleet_path)["events"][-1]
    assert active["stop_reason"] == "استراحة" and active["resumed_at"] is None
    assert active["duration_seconds"] >= 0 and fleet.call("GET", summary)["status"] == "started"
    other.call("GET", fleet_path, 404)
    verify_gps(driver, fleet, peer, other, public, shipment, sql)
    fix = fleet.call("GET", fleet_path + "/gps")["position"]
    assert datetime.fromisoformat(fleet.call("GET", summary)["last_location_at"]) == datetime.fromisoformat(fix["captured_at"])
    verify_incidents(admin, public, clients, driver, peer, shipment, sql)
    driver.call("POST", events, 204, resume)
    driver.call("POST", events, 204, resume)
    driver.call("POST", events, 409, {**resume, "version": 5})
    # Pin a known interval only in the disposable database to check hour boundaries.
    sql(f"""UPDATE trip_events SET recorded_at=(SELECT recorded_at FROM trip_events
             WHERE shipment_id='{shipment["id"]}' AND version=5) - interval '3661 seconds'
             WHERE shipment_id='{shipment["id"]}' AND version=4""")
    driver.call("POST", events, 204, {**stop, "version": 5, "stop_reason": "Fuel"})
    driver.call("POST", events, 204, {**resume, "version": 6})
    assert not driver.call("GET", "transport/trips")[0]["stopped"]
    stops = fleet.call("GET", fleet_path)["events"][-2:]
    assert [row["stop_reason"] for row in stops] == ["استراحة", "Fuel"]
    assert stops[0]["duration_seconds"] == 3661 and all(row["resumed_at"] for row in stops)
    assert stops[1]["duration_seconds"] >= 0
    staff, staff_id, _ = clients["warehouse"]
    scope = "admin/accounts/" + staff_id + "/warehouse"
    admin.call("PUT", scope, 204, {"previous": None, "warehouse_id": "WH-01"})
    assert staff.call("GET", "warehouse/inbound") == []
    staff.call("POST", "warehouse/inbound/" + shipment["id"] + "/receive", 404)
    admin.call("PUT", scope, 204, {"previous": "WH-01", "warehouse_id": None})
    driver.call("POST", events, 204, {"version": 7, "kind": "completed"})
    assert fleet.call("GET", summary) is None
    driver.call("POST", trip_path + "/phone-location", 409, phone_fix)
    driver.call("POST", events, 409, {**point, "version": 8})
    driver.call("POST", events, 409, {**stop, "version": 8})
    driver.call("POST", trip_path + "/incidents", 409, example)
    detail = fleet.call("GET", fleet_path)
    assert detail["status"] == "completed" and detail["version"] == 8
    delayed = {**phone_fix, "captured_at": recorded["recorded_at"]}
    driver.call("POST", trip_path + "/phone-location", 204, delayed)
    driver.call("POST", trip_path + "/phone-location", 204, delayed)
    phone_track = fleet.call("GET", fleet_path + "/gps")["track"]
    captured = datetime.fromisoformat(delayed["captured_at"])
    matching = [p for p in phone_track if datetime.fromisoformat(p["captured_at"]) == captured and p["lat"] == delayed["lat"]]
    assert len(matching) == 1 and datetime.fromisoformat(matching[0]["received_at"]) > captured

    assert detail["events"] == driver.call("GET", trip_path)["events"]
    assert [e["kind"] for e in detail["events"]] == ["assigned", "started", "checkpoint", "stopped", "stopped", "completed"]
    assert (
        sql(f"SELECT count(*) FROM access_events WHERE target_id='{shipment['id']}' AND action LIKE 'trip.%'")
        == "8"
    )
    print("Passed: fleet and driver scope, assignment, retries, trip progress and audit.", flush=True)
