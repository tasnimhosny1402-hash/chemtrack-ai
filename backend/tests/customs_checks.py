"""Verify jurisdiction isolation and approval against a submitted registration."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier


def verify_customs(admin, public, clients, shipment, draft, sql):
    officer, officer_id, _ = clients["customs"]
    peer, peer_id, _ = clients["second-customs"]
    owner = clients["owner"][0]
    queue = "customs/queue"
    summary = queue + "/summary"
    approve = f"{queue}/{shipment['id']}/approve"
    revision = {"version": shipment["version"]}
    origin = {"origins": [shipment["origin"]]}
    grant = f"admin/accounts/{officer_id}/customs-jurisdiction"
    peer_grant = f"admin/accounts/{peer_id}/customs-jurisdiction"
    public.call("GET", queue, 401)
    public.call("GET", summary, 401)
    for client in (admin, owner, clients["driver"][0]):
        client.call("GET", queue, 403)
        client.call("GET", summary, 403)
        client.call("POST", approve, 403, revision)
    officer.call("PUT", grant, 403, origin)
    admin.call("PUT", f"admin/accounts/{clients['owner'][1]}/customs-jurisdiction", 404, origin)
    admin.call("PUT", grant, 422, {"origins": ["unknown"]})
    assert officer.call("GET", queue) == []
    admin.call("PUT", grant, 204, origin)
    admin.call("PUT", peer_grant, 204, {"origins": ["sohar_free_zone"]})
    assert peer.call("GET", queue) == []
    peer.call("POST", approve, 404, revision)
    detail = f"{queue}/{shipment['id']}"
    peer.call("GET", detail, 404)
    owner.call("GET", detail, 403)
    public.call("GET", detail, 401)
    rows = officer.call("GET", queue)
    assert officer.call("GET", summary) == {"pending_count": len(rows)}
    assert peer.call("GET", summary) == {"pending_count": 0}
    assert officer.call("GET", detail) == rows[0]
    assert [r["id"] for r in rows] == [shipment["id"]]
    assert rows[0]["evidence"]["importer_license"]["number"] == "LOCAL-REGISTRATION-TEST"
    officer.call("POST", f"{queue}/{draft['id']}/approve", 404, revision)
    officer.call("POST", approve, 409, {"version": shipment["version"] - 1})
    admin.call("PUT", grant, 204, {"origins": []})
    assert officer.call("GET", queue) == []
    assert officer.call("GET", summary) == {"pending_count": 0}
    officer.call("POST", approve, 404, revision)
    admin.call("PUT", grant, 204, origin)
    permit_path = f"customs/permits/{shipment['id']}"
    officer.call("POST", permit_path, 404, revision)
    public.call("GET", "customs/permits", 401)
    public.call("POST", permit_path, 401, revision)
    for client in (admin, owner, clients["driver"][0]):
        client.call("GET", "customs/permits", 403)
        client.call("POST", permit_path, 403, revision)
    send_back = f"{queue}/{shipment['id']}/return"
    reason = "Please correct the material and origin."
    decision = {**revision, "reason": reason}
    for client in (admin, owner, clients["driver"][0]):
        client.call("POST", send_back, 403, decision)
    peer.call("POST", send_back, 404, decision)
    for invalid in ("   ", "a" * 1001):
        officer.call("POST", send_back, 422, {**decision, "reason": invalid})
    officer.call("POST", send_back, 204, decision)
    assert officer.call("GET", summary) == {"pending_count": 0}
    officer.call("POST", approve, 409, revision)
    assert officer.call("GET", queue) == []
    path = f"shipments/{shipment['id']}"
    returned = owner.call("GET", path)
    assert returned["status"] == "returned" and returned["return_reason"] == reason
    highlight = "shipments/highlight"
    newer = owner.call("POST", "shipments", 201, {"reference": "Newer draft"})
    assert owner.call("GET", highlight) == {k: returned[k] for k in (
        "id", "reference", "registration_number", "status", "return_reason",
    )}
    assert clients["second-owner"][0].call("GET", highlight) is None
    public.call("GET", highlight, 401)
    officer.call("GET", highlight, 403)
    clients["second-owner"][0].call("PUT", path + "/registration", 404, {"version": returned["version"]})
    keys = ("material_id", "quantity_kg", "origin", "warehouse_id", "carrier_id", "vehicle_id", "driver_id")
    fields = {key: returned[key] for key in keys}
    incomplete = owner.call("PUT", path + "/registration", 200,
                            {**fields, "version": returned["version"], "material_id": None})
    owner.call("POST", path + "/submit", 422, {"version": incomplete["version"]})
    saved = owner.call("PUT", path + "/registration", 200,
                       {**fields, "version": incomplete["version"], "material_id": "CHM-008",
                        "origin": "sohar_free_zone", "quantity_kg": 10})
    last = clients["traffic"][0].call("POST", "traffic/verify", 200, {"key": shipment["registration_number"]})
    assert last["status"] == "returned" and last["origin"] == "sohar_port" and last["material"]["un_number"] == "1830"
    resubmit = {"version": saved["version"]}
    pending = owner.call("POST", path + "/submit", 200, resubmit)
    assert owner.call("GET", highlight)["id"] == newer["id"]
    assert owner.call("POST", path + "/submit", 200, resubmit) == pending
    assert pending["registration_number"] == shipment["registration_number"] and pending["return_reason"] is None
    assert pending["status"] == "pending_customs" and officer.call("GET", queue) == []
    new_queue = peer.call("GET", queue)
    assert len(new_queue) == 1 and new_queue[0]["evidence"]["material_id"]["id"] == "CHM-008"
    officer.call("POST", approve, 404, {"version": pending["version"]})
    peer.call("POST", send_back, 409, decision)
    assert sql(f"""SELECT details->>'reason' FROM access_events WHERE target_id='{shipment["id"]}'
                   AND actor_id='{officer_id}' AND action='shipment.returned'""") == reason
    revision = {"version": pending["version"]}
    origin = {"origins": [pending["origin"]]}
    admin.call("PUT", grant, 204, origin)
    admin.call("PUT", peer_grant, 204, origin)
    ready = Barrier(2)

    def decide(client):
        ready.wait(timeout=5)
        # The verifier accepts either outcome and returns the HTTP status for this race.
        return client.call("POST", approve, (204, 409), revision)

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(decide, [officer, peer])) == [204, 409]
    for client in (officer, peer):
        assert client.call("GET", queue) == []
    path = f"shipments/{shipment['id']}"
    peer.call("GET", detail, 404)
    approved = owner.call("GET", path)
    assert approved["status"] == "customs_approved"
    assert owner.call("POST", path + "/submit", 200, {"version": shipment["version"] - 1}) == approved
    assert sql(f"""SELECT count(*) FROM access_events WHERE action='shipment.customs_approved'
                   AND target_id='{shipment["id"]}' AND actor_id IN ('{peer_id}','{officer_id}')""") == "1"
    assert approved["permit_number"] is None
    admin.call("PUT", peer_grant, 204, {"origins": ["sohar_port"]})
    assert peer.call("GET", "customs/permits") == []
    peer.call("POST", permit_path, 404, {"version": approved["version"]})
    admin.call("PUT", peer_grant, 204, origin)
    listed = officer.call("GET", "customs/permits")
    assert len(listed) == 1 and listed[0]["id"] == approved["id"]
    route = {"description": "Pilot route 12", "checkpoints": ["Gate 1", "نقطة 2"]}
    issue_revision = {"version": approved["version"], "approved_route": route}
    for invalid in ({"description": "  "}, {"description": "x"*301}, {"checkpoints": ["A"]*21},
                    {"checkpoints": [" "]}, {"checkpoints": ["A"*101]}, {"checkpoints": ["a\nb"]},
                    {"points": []}, {"checkpoints": [{"lat": 0, "lng": 0}]}):
        officer.call("POST", permit_path, 422, {**issue_revision, "approved_route": {**route, **invalid}})
    assert officer.call("GET", "customs/permits")[0]["approved_route"] is None
    peer.call("POST", permit_path, 409, revision)
    ready = Barrier(2)

    def issue(client):
        ready.wait(timeout=5)
        return client.call("POST", permit_path, 200, issue_revision)

    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = pool.map(issue, [officer, peer])
    assert first == second == officer.call("POST", permit_path, 200, issue_revision)
    assert first["approved_route"] == route
    for other in (None, {**route, "description": "Changed"}, {**route, "checkpoints": route["checkpoints"][::-1]}):
        officer.call("POST", permit_path, 409, {**issue_revision, "approved_route": other})
    assert officer.call("GET", "customs/permits")[0]["approved_route"] == route
    assert sql(f"""SELECT details->'approved_route'->>'description' FROM access_events
                   WHERE action='shipment.permit_issued' AND target_id='{shipment["id"]}'""") == route["description"]
    report = officer.call("GET", "reports/customs?shipment=" + shipment["registration_number"])
    assert report["rows"][0]["permit_number"] == first["permit_number"]
    issued = owner.call("GET", path)
    assert issued["permit_number"] == first["permit_number"] and issued["permit_issued_at"]
    assert issued["approved_route"] == route
    assert issued["status"] == "customs_approved"
    clients["second-owner"][0].call("GET", path, 404)
    assert peer.call("GET", "customs/permits")[0]["permit_number"] == issued["permit_number"]
    assert sql(f"""SELECT count(*) FROM access_events WHERE action='shipment.permit_issued'
                   AND target_id='{shipment["id"]}' AND actor_id IN ('{peer_id}','{officer_id}')""") == "1"
    admin.call("PUT", grant, 204, {"origins": []})
    admin.call("PUT", peer_grant, 204, {"origins": []})
    assert officer.call("GET", "customs/permits") == []
    officer.call("POST", permit_path, 404, issue_revision)
    print("Passed: permit issuance, retry, concurrent issuance, record scope and audit.", flush=True)
    print("Passed: customs jurisdiction changes, origin isolation, concurrent approval and audit.", flush=True)
