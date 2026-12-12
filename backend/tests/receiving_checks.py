from concurrent.futures import ThreadPoolExecutor


def verify_receiving(admin, public, clients, shipment, draft, password, sql):
    staff, staff_id, _ = clients["warehouse"]
    scope = "admin/accounts/" + staff_id + "/warehouse"
    inbound = "warehouse/inbound"
    detail = inbound + "/" + shipment["id"]
    receive = detail + "/receive"
    stock = "warehouse/inventory"
    material_id = clients["owner"][0].call("GET", "shipments/" + shipment["id"])["material_id"]
    history = stock + "/" + material_id
    for endpoint in (stock, history):
        public.call("GET", endpoint, 401)
        for role, (client, _, _) in clients.items():
            if role != "warehouse":
                client.call("GET", endpoint, 403)
        admin.call("GET", endpoint, 403)
    assert staff.call("GET", stock) == {"warehouse": None, "materials": []}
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
    assert staff.call("GET", stock)["materials"] == []
    staff.call("GET", history, 404)
    peer = type(public)(public.base)
    peer.login("user-warehouse", password, "warehouse")
    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = pool.map(lambda c: c.call("POST", receive), [staff, peer])
    assert first == second == staff.call("POST", receive)
    assert first["received_by"] == "user-warehouse"
    assert (
        first["received_at"]
        and first["received_at"]
        == clients["owner"][0].call("GET", "shipments/" + shipment["id"])["received_at"]
    )
    inventory = staff.call("GET", stock)
    assert inventory["warehouse"]["name_ar"] == first["warehouse_ar"]
    balance, = inventory["materials"]
    assert balance["material_id"] == material_id and balance["balance_kg"] == first["quantity_kg"]
    ledger = staff.call("GET", history)
    assert ledger["balance_kg"] == balance["balance_kg"]
    movement, = ledger["movements"]
    assert movement == {
        "shipment_id": shipment["id"], "registration_number": first["registration_number"],
        "kind": "receipt", "reserved_delta_kg": 0,
        "quantity_kg": first["quantity_kg"], "moved_at": first["received_at"], "received_by": first["received_by"],
    }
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
    assert staff.call("GET", stock)["materials"] == []
    assert staff.call("GET", "reports/warehouse?shipment=" + shipment["registration_number"])["rows"] == []
    staff.call("GET", history, 404)
    admin.call("PUT", scope, 204, {"previous": "WH-02", "warehouse_id": "WH-01"})
    assert staff.call("GET", history) == ledger
    print(
        "Passed: warehouse assignment, destination isolation, concurrent receipt, scoped visibility and audit.",
        flush=True,
    )
