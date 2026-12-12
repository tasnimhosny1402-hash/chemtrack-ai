from concurrent.futures import ThreadPoolExecutor

from report_checks import verify_incident_reports


def verify_environment(admin, public, clients, origin, incident_id, closed_id, sql):
    reviewer, _, org = clients["env"]
    outsider, _, other_org = clients["second-env"]
    safety = clients["safety"][0]
    queue = "environment/incidents"
    case = queue + "/" + incident_id
    record = case + "/assessment"
    area = "admin/environment-areas/" + origin
    body = {"outcome": "possible", "findings": "=Further inspection requested."}
    public.call("GET", queue, 401)
    for role in ("safety", "driver", "owner", "customs"):
        clients[role][0].call("GET", queue, 403)
        clients[role][0].call("POST", record, 403, body)
    admin.call("GET", queue, 403)
    assert reviewer.call("GET", queue) == []
    reviewer.call("PUT", area, 403, {"previous": None, "organization_id": org})
    admin.call("PUT", area, 422, {"previous": None, "organization_id": clients["safety"][2]})
    admin.call("PUT", area, 204, {"previous": None, "organization_id": org})
    assert [r["id"] for r in reviewer.call("GET", queue)] == [incident_id]
    reviewer.call("GET", queue + "/" + closed_id, 404)
    reviewer.call("POST", queue + "/" + closed_id + "/assessment", 404, body)
    assert reviewer.call("GET", case)["assessment"] is None
    assert reviewer.call("GET", "advisor")["records"][0]["id"] == incident_id
    reviewer.call("POST", "advisor/" + closed_id, 404, {"question":"status"})
    assert reviewer.call("POST", "advisor/" + incident_id, 200, {"question":"SDS version"})["state"] == "unsupported"
    outsider.call("POST", "advisor/" + incident_id, 404, {"question":"status"})
    assert outsider.call("GET", queue) == []
    outsider.call("GET", case, 404)
    outsider.call("POST", record, 404, body)
    reviewer.call("POST", record, 422, {**body, "findings": "  "})
    reviewer.call("POST", record, 422, {**body, "outcome": "automatic"})
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda _: reviewer.call("POST", record, 204, body), range(2)))
    reviewer.call("POST", record, 409, {**body, "outcome": "observed"})
    saved = reviewer.call("GET", case)["assessment"]
    assert saved["reviewer"] == "user-env" and saved["recorded_at"] and saved["findings"] == body["findings"]
    assert reviewer.call("GET", queue)[0]["assessed"] is True
    linked = safety.call("GET", "safety/incidents/" + incident_id)
    assert linked["assessment"] == saved and linked["status"] == "escalated"
    assert sql(f"SELECT count(*) FROM access_events WHERE target_id='{incident_id}' AND action='incident.environment_assessed'") == "1"
    verify_incident_reports(clients, incident_id, closed_id)
    admin.call("PUT", area, 204, {"previous": org, "organization_id": other_org})
    reviewer.call("GET", case, 404)
    reviewer.call("POST", record, 404, body)
    assert outsider.call("GET", case)["assessment"] == saved
    assert reviewer.call("GET", "reports/environment")["counts"] == {}
    print("Passed: escalated-only environmental scope, reassignment, concurrent retry, immutable findings and audit.", flush=True)
