"""Verify jurisdiction isolation and approval against a submitted registration."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier


def verify_customs(admin, public, clients, shipment, draft, sql):
    officer, officer_id, _ = clients["customs"]
    peer, peer_id, _ = clients["second-customs"]
    owner = clients["owner"][0]
    queue = "customs/queue"
    approve = f"{queue}/{shipment['id']}/approve"
    revision = {"version": shipment["version"]}
    origin = {"origins": [shipment["origin"]]}
    grant = f"admin/accounts/{officer_id}/customs-jurisdiction"
    peer_grant = f"admin/accounts/{peer_id}/customs-jurisdiction"
    public.call("GET", queue, 401)
    for client in (admin, owner, clients["driver"][0]):
        client.call("GET", queue, 403)
        client.call("POST", approve, 403, revision)
    officer.call("PUT", grant, 403, origin)
    admin.call("PUT", f"admin/accounts/{clients['owner'][1]}/customs-jurisdiction", 404, origin)
    admin.call("PUT", grant, 422, {"origins": ["unknown"]})
    assert officer.call("GET", queue) == []
    admin.call("PUT", grant, 204, origin)
    admin.call("PUT", peer_grant, 204, {"origins": ["sohar_free_zone"]})
    assert peer.call("GET", queue) == []
    peer.call("POST", approve, 404, revision)
    rows = officer.call("GET", queue)
    assert [r["id"] for r in rows] == [shipment["id"]]
    assert rows[0]["evidence"]["importer_license"]["number"] == "LOCAL-REGISTRATION-TEST"
    officer.call("POST", f"{queue}/{draft['id']}/approve", 404, revision)
    officer.call("POST", approve, 409, {"version": shipment["version"] - 1})
    admin.call("PUT", grant, 204, {"origins": []})
    assert officer.call("GET", queue) == []
    officer.call("POST", approve, 404, revision)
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
    approved = owner.call("GET", path)
    assert approved["status"] == "customs_approved"
    assert owner.call("POST", path + "/submit", 200, {"version": shipment["version"] - 1}) == approved
    assert sql(f"""SELECT count(*) FROM access_events WHERE action='shipment.customs_approved'
                   AND target_id='{shipment["id"]}' AND actor_id IN ('{peer_id}','{officer_id}')""") == "1"
    admin.call("PUT", grant, 204, {"origins": []})
    admin.call("PUT", peer_grant, 204, {"origins": []})
    print("Passed: customs jurisdiction changes, origin isolation, concurrent approval and audit.", flush=True)
