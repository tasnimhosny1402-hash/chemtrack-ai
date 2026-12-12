def verify_traffic(admin, public, clients, shipment, draft_token, sql):
    traffic, uid, _ = clients["traffic"]
    path = "traffic/verify"
    grant = f"admin/accounts/{uid}/traffic-jurisdiction"
    number, token = shipment["registration_number"], shipment["verification_token"]
    payload = {"key": number}
    assert traffic.call("GET", "me")["permissions"] == ["traffic.verify"]
    public.call("POST", path, 401, payload)
    for client in [admin, *(account[0] for name, account in clients.items() if name != "traffic")]:
        client.call("POST", path, 403, payload)
    for endpoint in ["customs/queue", "customs/permits", "reports/customs", "shipments/directory"]:
        traffic.call("GET", endpoint, 403)
    admin.call("PUT", grant.replace("traffic-", "customs-"), 404, {"origins": ["sohar_port"]})
    traffic.call("PUT", grant, 403, {"origins": ["sohar_port"]})
    absent = traffic.call("POST", path, 404, payload)
    admin.call("PUT", grant, 204, {"origins": ["sohar_port"]})
    for invalid in ["CT-2026", "", "CT-2026-%", "https://other.example/verify/" + token]:
        traffic.call("POST", path, 422, {"key": invalid})
    for key in (shipment["id"], draft_token, "CT-9999-99999"):
        assert traffic.call("POST", path, 404, {"key": key}) == absent
    result = traffic.call("POST", path, 200, {"key": number.lower()})
    qr = traffic.call("POST", path, 200, {"key": token})
    for item in (result, qr):
        assert item.pop("checked_at").endswith("+04:00")
        assert item["registration_number"] == number and item["status"] == "pending_customs"
        assert not item["permit_number"] and item["material"]["un_number"] == "1830"
        for kind, doc in item["documents"].items():
            assert doc["state"] == ("missing" if kind in {"license", "eligibility"} else "current")
        assert not {"id", "reference", "verification_token", "organization_id", "return_reason"} & item.keys()
    assert result == qr
    assert sql(f"""SELECT string_agg(details->>'method',',' ORDER BY id) FROM access_events
        WHERE actor_id='{uid}' AND target_id='{shipment["id"]}' AND action='traffic.verified'""") == "number,qr"
    # Pre-return submissions lacked origin and quantity in the original audit snapshot.
    sql(f"""UPDATE access_events SET details=details-'origin'-'quantity_kg'
            WHERE target_id='{shipment["id"]}' AND action='shipment.submitted'""")
    legacy = traffic.call("POST", path, 200, payload)
    assert legacy["origin"] == result["origin"] and legacy["material"] == result["material"]
    sql(f"""UPDATE access_events SET details=details || jsonb_build_object(
        'origin',s.origin,'quantity_kg',s.quantity_kg::text) FROM shipments s
        WHERE target_id=s.id AND s.id='{shipment["id"]}' AND action='shipment.submitted'""")
    old = sql("SELECT expires_on FROM drivers WHERE id='DRV-2041'")
    sql("UPDATE drivers SET expires_on=CURRENT_DATE-1 WHERE id='DRV-2041'")
    assert traffic.call("POST", path, 200, payload)["documents"]["driver"]["state"] == "expired"
    sql(f"UPDATE drivers SET expires_on='{old}' WHERE id='DRV-2041'")
    print("Passed: exact traffic inspection, current registry dates, no listing, QR scope and audit.", flush=True)


def verify_reassignment(admin, clients, shipment):
    traffic, uid, _ = clients["traffic"]
    grant = f"admin/accounts/{uid}/traffic-jurisdiction"
    payload = {"key": shipment["verification_token"]}
    traffic.call("POST", "traffic/verify", 404, payload)
    admin.call("PUT", grant, 204, {"origins": ["sohar_free_zone"]})
    result = traffic.call("POST", "traffic/verify", 200, payload)
    assert result["permit_number"] and float(result["material"]["quantity_kg"]) == 10
    assert result["material"]["un_number"] == "3082"
    admin.call("PUT", grant, 204, {"origins": []})
    traffic.call("POST", "traffic/verify", 404, payload)
    admin.call("PUT", grant, 204, {"origins": ["sohar_port", "sohar_free_zone"]})
