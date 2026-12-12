from concurrent.futures import ThreadPoolExecutor


def verify_delivery(admin, public, clients, shipment, draft, password, sql):
    owner, _, _ = clients["owner"]
    staff, staff_id, _ = clients["warehouse"]
    recipient, _, org_id = clients["recipient"]
    foreign, _, other_id = clients["second-recipient"]
    sid = shipment["id"]
    order = "delivery/orders/" + sid
    release = "warehouse/releases/" + sid
    receive = "recipient/deliveries/" + sid
    payload = {"recipient_id": org_id}
    public.call("GET", release, 401)
    recipient.call("GET", "warehouse/inventory", 403)
    staff.call("POST", order, 403, payload)
    owner.call("POST", release + "/release", 403)
    staff.call("POST", receive + "/confirm", 403)
    clients["second-owner"][0].call("POST", order, 404, payload)
    owner.call("POST", "delivery/orders/" + draft["id"], 404, payload)
    owner.call("POST", order, 422, {"recipient_id": clients["warehouse"][2]})
    owner.call("POST", order, 422, {**payload, "quantity_kg": 9999})
    staff.call("POST", release + "/release", 404)
    created = owner.call("POST", order, 200, payload)
    assert created == owner.call("POST", order, 200, payload)
    owner.call("POST", order, 409, {"recipient_id": other_id})
    assert created["status"] == "requested" and recipient.call("GET", "recipient/deliveries") == []
    recipient.call("POST", receive + "/confirm", 404)
    scope = "admin/accounts/" + staff_id + "/warehouse"
    admin.call("PUT", scope, 204, {"previous": "WH-01", "warehouse_id": "WH-02"})
    assert staff.call("GET", "warehouse/releases") == []
    staff.call("POST", release + "/release", 404)
    admin.call("PUT", scope, 204, {"previous": "WH-02", "warehouse_id": "WH-01"})

    def race(client, username, path):
        peer = type(public)(public.base)
        peer.login(username, password, username.removeprefix("user-"))
        with ThreadPoolExecutor(max_workers=2) as pool:
            a, b = pool.map(lambda c: c.call("POST", path), (client, peer))
        assert a == b == client.call("POST", path)
        return a

    assert race(staff, "user-warehouse", release + "/release")["status"] == "released"
    history = "warehouse/inventory/" + created["material_id"]
    balance = staff.call("GET", history)
    qty = created["quantity_kg"]
    assert (balance["balance_kg"], balance["reserved_kg"], balance["available_kg"]) == (qty, qty, 0)
    assert [m["kind"] for m in balance["movements"]] == ["release", "receipt"]
    assert foreign.call("GET", "recipient/deliveries") == []
    foreign.call("GET", receive, 404)
    foreign.call("POST", receive + "/confirm", 404)
    assert race(recipient, "user-recipient", receive + "/confirm")["status"] == "delivered"
    assert owner.call("GET", order)["confirmed_at"] == staff.call("GET", release)["confirmed_at"]
    balance = staff.call("GET", history)
    assert (balance["balance_kg"], balance["reserved_kg"], balance["available_kg"]) == (0, 0, 0)
    assert [m["quantity_kg"] for m in balance["movements"]] == [-qty, 0, qty]
    assert sql(f"SELECT count(*) FROM access_events WHERE target_id='{sid}' AND action LIKE 'delivery.%'") == "3"
    print("Passed: final delivery, reservation and deduction, cross-recipient and warehouse isolation, concurrent retries.", flush=True)
