from concurrent.futures import ThreadPoolExecutor


def verify_receiving(admin, public, clients, shipment, draft, password, sql):
    staff, staff_id, _ = clients["warehouse"]
    scope = "admin/accounts/" + staff_id + "/warehouse"
    inbound = "warehouse/inbound"
    detail = inbound + "/" + shipment["id"]
    receive = detail + "/receive"
    public.call("GET", inbound, 401)
    for client in [admin, clients["transport"][0], clients["owner"][0], clients["driver"][0]]:
        client.call("POST", receive, 403)
    staff.call("PUT", scope, 403, {"previous": None, "warehouse_id": "WH-01"})
    admin.call("PUT", scope, 422, {"previous": None, "warehouse_id": "absent"})
    assert staff.call("GET", inbound) == []
    admin.call("PUT", scope, 204, {"previous": None, "warehouse_id": "WH-02"})
    assert staff.call("GET", inbound) == []
    staff.call("GET", detail, 404)
    staff.call("POST", receive, 404)
    admin.call("PUT", scope, 409, {"previous": None, "warehouse_id": "WH-01"})
    admin.call("PUT", scope, 204, {"previous": "WH-02", "warehouse_id": "WH-01"})
    staff.call("POST", inbound + "/" + draft["id"] + "/receive", 404)
    assert [r["id"] for r in staff.call("GET", inbound)] == [shipment["id"]]
    assert staff.call("GET", detail)["received_at"] is None
    peer = type(public)(public.base)
    peer.login("user-warehouse", password)
    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = pool.map(lambda c: c.call("POST", receive), [staff, peer])
    assert first == second == staff.call("POST", receive)
    assert first["received_by"] == "user-warehouse"
    assert (
        first["received_at"]
        and first["received_at"]
        == clients["owner"][0].call("GET", "shipments/" + shipment["id"])["received_at"]
    )
    fleet_path = "transport/fleet/" + shipment["id"]
    assert first["received_at"] == clients["transport"][0].call("GET", fleet_path)["received_at"]
    clients["second-owner"][0].call("GET", "shipments/" + shipment["id"], 404)
    assert (
        sql(
            f"SELECT count(*) FROM access_events WHERE target_id='{shipment['id']}' AND actor_id='{staff_id}' AND action='warehouse.received'"
        )
        == "1"
    )
    admin.call("PUT", scope, 204, {"previous": "WH-01", "warehouse_id": "WH-02"})
    staff.call("GET", detail, 404)
    staff.call("POST", receive, 404)
    admin.call("PUT", scope, 204, {"previous": "WH-02", "warehouse_id": "WH-01"})
    print(
        "Passed: warehouse assignment, destination isolation, concurrent receipt, scoped visibility and audit.",
        flush=True,
    )
