"""Check ordinary staff onboarding and the limits of the manager designation."""


def verify_team(admin, public, clients, password, sql):
    public.call("GET", "team", 401)
    admin.call("GET", "team", 403)
    carrier = clients["transport"][0]
    carrier.call("GET", "team", 403)
    unauthorized = {"username": "team-attempt", "password": password, "role": "admin"}
    carrier.call("POST", "team/accounts", 403, unauthorized)
    admin.call(
        "PATCH",
        "admin/accounts/" + clients["driver"][1],
        422,
        {"roles": ["driver"], "active": True, "team_manager": True},
    )

    def appoint(role, enabled=True):
        client, uid, _ = clients[role]
        admin.call(
            "PATCH", "admin/accounts/" + uid, 204, {"roles": [role], "active": True, "team_manager": enabled}
        )
        client.call("GET", "me", 401)
        client.login("user-" + role, password, role)
        return client

    def add(client, role, username, **extra):
        return client.call(
            "POST", "team/accounts", 201, {"username": username, "password": password, "role": role, **extra}
        )

    carrier = appoint("transport")
    info = carrier.call("GET", "team")
    assert info["roles"] == ["driver"] and [d["id"] for d in info["drivers"]] == ["DRV-2042"]
    assert all(a["roles"] == ["driver"] for a in info["accounts"])
    assert any(a["username"] == "trip-driver" and a["driver_name_ar"] for a in info["accounts"])
    carrier.call("POST", "team/accounts", 422, {**unauthorized, "role": "transport"})
    privileged = admin.call("POST", "admin/accounts", 201, {
        "username": "dispatch-driver", "roles": ["transport", "driver"],
        "organization_id": clients["transport"][2], "password": password,
    })
    assert privileged["id"] not in {a["id"] for a in carrier.call("GET", "team")["accounts"]}
    for target in [privileged["id"], clients["transport"][1], clients["driver"][1]]:
        carrier.call("PUT", "team/drivers/" + target + "/status", 404, {"active": False})
        carrier.call("PUT", "team/accounts/" + target + "/driver", 404, {"driver_id": "DRV-2042"})
    assert clients["driver"][1] not in {a["id"] for a in info["accounts"]}
    carrier.call("GET", "admin/directory", 403)
    carrier.call("POST", "team/accounts", 422, unauthorized)
    for extra in [{"team_manager": True}, {"organization_id": clients["driver"][2]}]:
        carrier.call("POST", "team/accounts", 422, {**unauthorized, "role": "driver", **extra})
    carrier.call("POST", "team/accounts", 404, {**unauthorized, "role": "driver", "driver_id": "DRV-2055"})
    assert all(a["username"] != unauthorized["username"] for a in carrier.call("GET", "team")["accounts"])
    carrier.call("PUT", "team/accounts/" + clients["driver"][1] + "/driver", 404, {"driver_id": "DRV-2042"})
    member = add(carrier, "driver", "team-driver")
    account = type(public)(public.base)
    account.login("team-driver", password, "driver")
    assert account.call("GET", "me")["roles"] == ["driver"]
    account.call("GET", "team", 403)
    path = "team/accounts/" + member["id"] + "/driver"
    carrier.call("PUT", path, 409, {"driver_id": "DRV-2041"})
    carrier.call("PUT", path, 204, {"driver_id": "DRV-2042"})
    carrier.call("PUT", path, 204, {"driver_id": "DRV-2042"})
    assert carrier.call("GET", "team")["drivers"] == []
    status = "team/drivers/" + member["id"] + "/status"
    account.call("PUT", status, 403, {"active": False})
    for _ in range(2):
        carrier.call("PUT", status, 204, {"active": False})
    account.call("GET", "me", 401)
    public.call("POST", "auth/login", 401, {"username": "team-driver", "password": password, "role": "driver"})
    carrier.call("PUT", status, 204, {"active": True})
    account.call("GET", "me", 401)
    account.login("team-driver", password, "driver")
    row = next(a for a in carrier.call("GET", "team")["accounts"] if a["id"] == member["id"])
    assert row["active"] and not row["carrier_suspended"] and row["driver_id"] == "DRV-2042"
    assert sql("SELECT count(*) FROM access_events WHERE action='team.driver_status_changed'") == "2"
    carrier.call("PUT", status, 204, {"active": False})
    admin.call("PATCH", "admin/accounts/" + member["id"], 204, {"roles": ["driver"], "active": False})
    carrier.call("PUT", status, 204, {"active": False})
    carrier.call("PUT", status, 403, {"active": True})
    # Free the second registry record again for the independent browser onboarding test.
    admin.call(
        "PUT",
        "admin/fleet-links/TRN-201",
        409,
        {"version": 2, "organization_id": clients["transport"][2], "drivers": {}},
    )
    registry = admin.call("GET", "admin/fleet-links")
    fleet = next(r for r in registry["carriers"] if r["id"] == "TRN-201")
    existing_driver = next(r for r in registry["drivers"] if r["id"] == "DRV-2041")
    admin.call(
        "PUT",
        "admin/fleet-links/TRN-201",
        204,
        {
            "version": fleet["version"],
            "organization_id": fleet["organization_id"],
            "drivers": {"DRV-2041": existing_driver["account_id"]},
        },
    )

    for role in ("owner", "warehouse", "recipient", "customs", "env", "safety"):
        manager = appoint(role)
        assert manager.call("GET", "team")["roles"] == [role]
        if role == "customs":
            manager.call("POST", "team/accounts", 409, {**unauthorized, "role": role})
            admin.call(
                "PUT",
                "admin/accounts/" + clients[role][1] + "/customs-jurisdiction",
                204,
                {"origins": ["sohar_port"]},
            )
        child = add(manager, role, "team-" + role)
        record = next(a for a in admin.call("GET", "admin/directory")["accounts"] if a["id"] == child["id"])
        assert record["organization_id"] == clients[role][2] and not record["team_manager"]
        if role == "warehouse":
            assert record["warehouse_id"] == "WH-01"
            admin.call(
                "PUT",
                "admin/accounts/" + child["id"] + "/warehouse",
                204,
                {"previous": "WH-01", "warehouse_id": "WH-02"},
            )
            assert child["id"] not in {a["id"] for a in manager.call("GET", "team")["accounts"]}
        if role == "customs":
            assert record["origins"] == ["sohar_port"]
            admin.call(
                "PUT", "admin/accounts/" + clients[role][1] + "/customs-jurisdiction", 204, {"origins": []}
            )
            assert manager.call("GET", "team")["accounts"] == []
        appoint(role, False).call("GET", "team", 403)

    print(
        "Passed: manager designation, organization and facility scope, driver binding, access revocation and all organization types.",
        flush=True,
    )
