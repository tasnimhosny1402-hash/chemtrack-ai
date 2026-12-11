from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

from environment_checks import verify_environment


def verify_incidents(admin, public, clients, driver, peer, shipment, sql):
    path = "transport/trips/" + shipment["id"]
    reports = path + "/incidents"
    report = {"request_id": str(uuid4()), "description": "Stop for inspection"}
    safety, _, organization = clients["safety"]
    outside = clients["second-safety"][0]
    area = "admin/safety-areas/" + driver.call("GET", path)["origin"]
    queue = "safety/incidents"
    public.call("POST", reports, 401, report)
    peer.call("POST", reports, 404, report)
    clients["transport"][0].call("POST", reports, 403, report)
    driver.call("POST", reports, 422, {**report, "description": "  "})
    with ThreadPoolExecutor(max_workers=2) as pool:
        ids = list(pool.map(lambda _: driver.call("POST", reports, 201, report)["id"], range(2)))
    assert ids[0] == ids[1]
    driver.call("POST", reports, 409, {**report, "description": "Changed"})
    assert len(driver.call("GET", path)["incidents"]) == 1
    assert safety.call("GET", queue) == []
    incident = queue + "/" + ids[0]
    decision = {"status": "closed", "note": "Inspection complete"}
    admin.call("GET", queue, 403)
    driver.call("POST", incident + "/review", 403, decision)
    assignment = {"previous": None, "organization_id": organization}
    safety.call("PUT", area, 403, assignment)
    admin.call("PUT", area, 422, {**assignment, "organization_id": clients["transport"][2]})
    admin.call("PUT", area, 204, assignment)
    assert safety.call("GET", queue)[0]["id"] == ids[0]
    assert safety.call("GET", incident)["description"] == report["description"]
    assert outside.call("GET", queue) == []
    outside.call("GET", incident, 404)
    outside.call("POST", incident + "/review", 404, decision)
    safety.call("POST", incident + "/review", 422, {**decision, "note": " "})
    safety.call("POST", incident + "/review", 204, decision)
    safety.call("POST", incident + "/review", 204, decision)
    safety.call("POST", incident + "/review", 409, {**decision, "status": "escalated"})
    assert driver.call("GET", path)["incidents"][0]["status"] == "closed"
    assert sql(f"SELECT count(*) FROM access_events WHERE target_id='{ids[0]}'") == "2"
    another = driver.call("POST", reports, 201, {**report, "request_id": str(uuid4())})
    safety.call("POST", queue + "/" + another["id"] + "/review", 204, {**decision, "status": "escalated"})
    verify_environment(admin, public, clients, driver.call("GET", path)["origin"], another["id"], ids[0], sql)
    admin.call("PUT", area, 204, {"previous": organization, "organization_id": None})
    safety.call("GET", incident, 404)
    print("Passed: active-trip reporting, idempotency, safety area isolation, review and audit.", flush=True)
