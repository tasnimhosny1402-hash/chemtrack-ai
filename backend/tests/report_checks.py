import csv
from io import StringIO


def csv_rows(client, kind, query=""):
    path = f"/api/reports/{kind}/export" + query
    with client.http.open(client.base + path) as response:
        assert response.headers.get_content_type() == "text/csv"
        assert ".csv" in response.headers["Content-Disposition"]
        return list(csv.DictReader(StringIO(response.read().decode("utf-8-sig"))))


def verify_reports(admin, public, clients, shipment):
    reports = {"owner": "importer", "transport": "fleet", "warehouse": "warehouse",
               "customs": "customs", "safety": "safety", "env": "environment"}
    for role in (*reports, "driver", "recipient", "admin"):
        client = admin if role == "admin" else clients[role][0]
        for kind in reports.values():
            path = "reports/" + kind
            if kind != reports.get(role):
                client.call("GET", path, 403)
                client.call("GET", path + "/export", 403)
            else:
                client.call("GET", path)
                if kind in ("warehouse", "importer", "fleet"):
                    client.call("GET", path + "/export", 403)
    public.call("GET", "reports/safety", 401)
    public.call("GET", "reports/environment/export", 401)
    query = "?shipment=" + shipment["registration_number"]
    for role, kind in (("owner", "importer"), ("warehouse", "warehouse"), ("transport", "fleet")):
        report = clients[role][0].call("GET", "reports/" + kind + query)
        assert sum(report["counts"].values()) == 1 and report["rows"][0]["shipment"] == shipment["registration_number"]
        assert "verification_token" not in report["rows"][0]
    assert not clients["second-owner"][0].call("GET", "reports/importer" + query)["rows"]
    assert not clients["customs"][0].call("GET", "reports/customs" + query)["rows"]
    assert not csv_rows(clients["customs"][0], "customs", query)
    print("Passed: all report and export permissions, importer, fleet and facility reporting.", flush=True)


def verify_incident_reports(clients, incident_id, closed_id):
    env = clients["env"][0]
    safety = clients["safety"][0]
    environmental = env.call("GET", "reports/environment")
    assert environmental["counts"] == {"possible": 1}
    row, = environmental["rows"]
    assert row["id"] == incident_id and row["status"] == "possible"
    assert row["findings"] and "description" not in row
    report = safety.call("GET", "reports/safety")
    assert report["counts"] == {"escalated": 1, "closed": 1}
    assert {r["id"] for r in report["rows"]} == {incident_id, closed_id}
    for client, kind, outsider in [(env,"environment","second-env"), (safety,"safety","second-safety")]:
        query = "?shipment=" + row["shipment"].lower()
        exported = csv_rows(client, kind, query)
        assert {r["id"] for r in exported} == {r["id"] for r in client.call("GET", "reports/" + kind + query)["rows"]}
        if kind == "environment":
            assert exported[0]["findings"].startswith("'=")
        assert not csv_rows(client, kind, "?end=2000-01-01")
        path = "reports/" + kind
        assert client.call("GET", path + "?start=2099-01-01")["counts"] == {}
        client.call("GET", path + "?start=2030-01-01&end=2020-01-01", 422)
        assert not clients[outsider][0].call("GET", path)["rows"]
        assert not csv_rows(clients[outsider][0], kind)
