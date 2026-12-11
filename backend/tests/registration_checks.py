"""Phase 2 contract checks against the verifier's isolated PostgreSQL database."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier


def verify_registration(admin, owner, peer, second, public, driver, org_id, sql):
    directory = owner.call("GET", "shipments/directory")
    assert directory["sample_data"] and len(directory["materials"]) == 8
    assert directory["importer_license"] is None
    public.call("GET", "shipments/directory", 401)
    driver.call("GET", "shipments/directory", 403)
    draft = owner.call("POST", "shipments", 201, {"reference": "Registration gate"})
    path = "shipments/" + draft["id"]
    update, submit = path + "/registration", path + "/submit"
    v1 = {"version": draft["version"]}
    missing = owner.call("POST", submit, 422, v1)["detail"]["fields"]
    assert {
        "material_id",
        "quantity_kg",
        "warehouse_id",
        "origin",
        "carrier_id",
        "vehicle_id",
        "driver_id",
        "importer_license",
    } == set(missing)
    data = {
        **v1,
        "material_id": "CHM-001",
        "quantity_kg": 1250.5,
        "origin": "sohar_port",
        "warehouse_id": "WH-01",
        "carrier_id": "TRN-201",
        "vehicle_id": "VH-3317",
        "driver_id": "DRV-2041",
    }
    second.call("PUT", update, 404, data)
    second.call("POST", submit, 404, v1)
    driver.call("POST", submit, 403, v1)
    public.call("POST", submit, 401, v1)
    for change, field, reason in [
        ({"vehicle_id": "VH-4102"}, "vehicle_id", "carrier_mismatch"),
        ({"driver_id": "DRV-2055"}, "driver_id", "carrier_mismatch"),
        ({"material_id": "CHM-005", "warehouse_id": "WH-02"}, "warehouse_id", "incompatible"),
        ({"vehicle_id": "VH-3320", "quantity_kg": 25001}, "quantity_kg", "capacity"),
        ({"material_id": "unknown"}, "material_id", "unknown"),
    ]:
        invalid = owner.call("PUT", update, 422, {**data, **change})
        assert invalid["detail"]["fields"][field] == reason
    owner.call("PUT", update, 422, {**data, "quantity_kg": -1})
    owner.call("PUT", update, 422, {**data, "origin": "unknown"})
    assert owner.call("GET", path) == draft
    expired_fleet = {**data, "carrier_id": "TRN-203", "vehicle_id": "VH-5009", "driver_id": "DRV-2060"}
    saved = owner.call("PUT", update, 200, expired_fleet)
    bad = owner.call("POST", submit, 422, {"version": saved["version"]})["detail"]["fields"]
    assert all(bad[k] == "expired" for k in ("carrier_id", "driver_id", "vehicle_id"))
    assert owner.call("GET", path) == saved
    owner.call("PUT", update, 409, data)
    owner.call("POST", submit, 409, v1)
    corrected = owner.call("PUT", update, 200, {**data, "version": saved["version"]})
    v3 = {"version": corrected["version"]}
    license_path = "admin/organizations/" + org_id + "/importer-license"
    license_data = {"number": "LOCAL-REGISTRATION-TEST", "expires_on": "2000-01-01"}
    owner.call("PUT", license_path, 403, license_data)
    admin.call("PUT", license_path, 204, license_data)
    assert owner.call("POST", submit, 422, v3)["detail"]["fields"]["importer_license"] == "expired"
    assert owner.call("GET", path) == corrected
    admin.call("PUT", license_path, 204, {**license_data, "expires_on": "2099-01-01"})
    ready = Barrier(2)

    def race(client):
        ready.wait(timeout=5)
        return client.call("POST", submit, 200, v3)

    with ThreadPoolExecutor(max_workers=2) as pool:
        first, retry = pool.map(race, [owner, peer])
    assert retry == first == owner.call("GET", path)
    assert (
        first["status"] == "pending_customs"
        and first["submitted_at"]
        and first["registration_number"].startswith("CT-")
    )
    assert first["version"] == corrected["version"] + 1
    owner.call("PUT", update, 409, {**data, "version": first["version"]})
    second.call("GET", path, 404)
    assert sql("SELECT count(*) FROM access_events WHERE action='shipment.submitted'") == "1"
    assert (
        sql(
            "SELECT details->'registry'->'importer_license'->>'number' FROM access_events WHERE action='shipment.submitted'"
        )
        == license_data["number"]
    )
    print(
        "Passed: registration validation, tenant and role scope, stale edits, concurrent submission and audit.",
        flush=True,
    )
    return first
