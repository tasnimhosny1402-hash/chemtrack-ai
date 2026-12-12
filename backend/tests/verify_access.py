"""Verify the built Compose image using a disposable database and API container."""

import http.cookiejar
import json
import os
import secrets
import subprocess
import sys
import time
from pathlib import Path
from urllib import error, request
from uuid import uuid4

from traffic_checks import verify_traffic, verify_reassignment
from report_checks import verify_reports
from receiving_checks import verify_receiving
from delivery_checks import verify_delivery
from team_checks import verify_team
from transport_checks import verify_transport
from customs_checks import verify_customs
from registration_checks import verify_registration

ROOT = Path(__file__).resolve().parents[2]
os.chdir(ROOT)


def command(*args, stdin=None):
    return subprocess.run(args, input=stdin, capture_output=True, text=True, check=True).stdout.strip()


class Client:
    def __init__(self, base):
        self.base = base
        self.cookies = http.cookiejar.CookieJar()
        self.http = request.build_opener(request.HTTPCookieProcessor(self.cookies))

    def call(self, method, path, status=200, data=None, header=True, extra_headers=None):
        headers = {"Content-Type": "application/json", **(extra_headers or {})}
        if header:
            headers["X-ChemTrack-Request"] = "1"
        req = request.Request(
            self.base + "/api/" + path,
            method=method,
            headers=headers,
            data=json.dumps(data).encode() if data is not None else None,
        )
        try:
            response = self.http.open(req, timeout=10)
        except error.HTTPError as exc:
            response = exc
        with response:
            if isinstance(status, tuple) and response.status in status:
                return response.status
            if response.status != status:
                raise AssertionError(f"{method} {path}: expected {status}, received {response.status}")
            body = response.read()
            return json.loads(body) if body else None

    def login(self, username, password, role):
        self.call("POST", "auth/login", 204, {"username": username, "password": password, "role": role})


def wait_ready(client):
    for _ in range(80):
        try:
            if client.call("GET", "health/ready") == {"status": "ready"}:
                return
        except (OSError, AssertionError):
            time.sleep(0.5)
    raise RuntimeError("Isolated API did not become ready")


def verify():
    suffix = uuid4().hex
    database = "ct_test_" + suffix
    container = "ct-access-test-" + suffix
    compose = ("docker", "compose")
    db = (*compose, "exec", "-T", "db")
    command(*db, "createdb", "-U", "postgres", "-O", "chemtrack_app", database)
    try:
        command(
            *compose,
            "run",
            "-d",
            "--no-deps",
            "--name",
            container,
            "-e",
            "PGDATABASE=" + database,
            "-e", "CHEMTRACK_MAPS_BROWSER_KEY=",  # No external map requests from the disposable fixture.
            *([] if "--live-brief" in sys.argv else ["-e", "OPENAI_API_KEY="]),
            "-p",
            "127.0.0.1::8000",
            "api",
        )
        port = command("docker", "port", container, "8000/tcp").split(":")[-1]
        base = "http://127.0.0.1:" + port
        public, admin = Client(base), Client(base)
        wait_ready(public)
        password = secrets.token_urlsafe(24)
        command(
            "docker",
            "exec",
            "-i",
            container,
            "python",
            "-m",
            "app.access.bootstrap",
            "test-admin",
            "--password-stdin",
            stdin=password + "\n",
        )
        public.call("GET", "me", 401)
        public.call("POST", "shipments", 401, {"reference": "sample"})
        public.call("POST", "auth/login", 403, {"username": "test-admin", "password": password, "role": "admin"}, header=False)
        credentials = {"username": "test-admin", "password": password}
        public.call("POST", "auth/login", 422, credentials)
        public.call("POST", "auth/login", 422, {**credentials, "role": "unknown"})
        public.call("POST", "auth/login", 401, {**credentials, "role": "driver"})
        public.call("GET", "me", 401)
        admin.login("test-admin", password, "admin")
        directory = admin.call("GET", "admin/directory")
        public.call("GET", "admin/directory", 401)
        roles = public.call("GET", "auth/roles")
        assignable = set().union(*directory["allowed_roles"].values())
        assert len(roles) == len(assignable) == 10
        assert set(roles) == assignable == {f["role"] for f in directory["features"]}
        assert len({f["key"] for f in directory["features"]}) == 20
        admin.call("GET", "shipments", 403)
        original_admin = admin.call("GET", "me")
        assert "fleet.demo.view" in original_admin["permissions"]
        admin.call(
            "PATCH", "admin/accounts/" + original_admin["id"], 409, {"active": False, "roles": ["admin"]}
        )
        types = {
            "owner": "importer",
            "transport": "carrier",
            "driver": "carrier",
            "warehouse": "warehouse",
            "recipient": "recipient",
            "customs": "customs",
            "traffic": "traffic",
            "env": "environment",
            "safety": "safety",
        }
        clients = {}
        for name, kind in [*types.items(), ("second-owner", "importer"), ("second-safety", "safety"), ("second-env", "environment"), ("second-customs", "customs"), ("second-recipient", "recipient")]:
            role = name.removeprefix("second-")
            org = admin.call("POST", "admin/organizations", 201, {"name": name, "kind": kind})
            login = "user-" + name
            data = {"username": login, "roles": [role], "password": password, "organization_id": org["id"]}
            account = admin.call("POST", "admin/accounts", 201, data)
            client = Client(base)
            client.login(login, password, role)
            identity = client.call("GET", "me")
            assert identity["organization_id"] == org["id"] and identity["roles"] == [role]
            assert "features" not in identity
            assert ("fleet.demo.view" in identity["permissions"]) == (role in {"transport", "safety"})
            client.call("GET", "admin/directory", 403)
            if role != "owner":
                client.call("GET", "shipments", 403)
                client.call("POST", "shipments", 403, {"reference": "a"})
            clients[name] = client, account["id"], org["id"]
        public.call("GET", "advisor", 401)
        admin.call("GET", "advisor", 403)
        for name, (client, _, _) in clients.items():
            allowed = name.removeprefix("second-") in {"transport", "driver", "safety", "env"}
            client.call("GET", "advisor", 200 if allowed else 403)
            if not allowed:
                client.call("POST", "advisor/" + str(uuid4()), 403, {"question": "status"})
        owner, uid, org_id = clients["owner"]
        second, _, other_org = clients["second-owner"]
        admin.call(
            "POST",
            "admin/accounts",
            422,
            {"username": "wrong-role", "roles": ["admin"], "organization_id": org_id, "password": password},
        )
        owner.call("POST", "shipments", 422, {"reference": "a", "organization_id": other_org})
        draft = owner.call("POST", "shipments", 201, {"reference": "local access test"})
        path = "shipments/" + draft["id"]
        assert owner.call("GET", path) == draft
        assert owner.call("GET", "shipments") == [draft]
        assert second.call("GET", "shipments") == []
        second.call("GET", path, 404)
        public.call("GET", path, 401)
        c = next(iter(owner.cookies))
        assert (
            c.path == "/api"
            and c.has_nonstandard_attr("HttpOnly")
            and c.get_nonstandard_attr("SameSite").lower() == "strict"
        )

        def sql(query):
            return command(
                *db, "psql", "-XAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c", query
            )

        assert sql(
            "SELECT actor_id || '/' || organization_id || '/' || target_id FROM access_events WHERE action='shipment.draft_created'"
        ) == "/".join([uid, org_id, draft["id"]])
        peer = Client(base)
        peer.login("user-owner", password, "owner")
        registered = verify_registration(
            admin, owner, peer, second, public, clients["driver"][0], org_id, sql
        )
        public_path = "public/verification/"
        token = registered["verification_token"]
        assert token and token != registered["id"] and draft["verification_token"] is None
        draft_token = sql(f"SELECT verification_token FROM shipments WHERE id='{draft['id']}'")
        for invalid in (draft_token, registered["id"], "CT-9999-99999", str(uuid4())):
            public.call("GET", public_path + invalid, 404)
        verified = {"registration_number": registered["registration_number"], "status": "registered"}
        assert public.call("GET", public_path + token) == verified
        assert public.call("GET", public_path + registered["registration_number"]) == verified
        command("docker", "restart", container)
        # Docker Desktop can allocate another host port on restart.
        port = command("docker", "port", container, "8000/tcp").split(":")[-1]
        base = "http://127.0.0.1:" + port
        for client in [public, admin, *(entry[0] for entry in clients.values())]:
            client.base = base
        wait_ready(owner)
        assert owner.call("GET", path) == draft
        assert sql("SELECT version_num FROM alembic_version") == "0024_permit_route"
        assert owner.call("GET", "shipments/" + registered["id"]) == registered
        assert public.call("GET", public_path + token) == verified
        verify_traffic(admin, public, clients, registered, draft_token, sql)
        verify_customs(admin, public, clients, registered, draft, sql)
        verify_reassignment(admin, clients, registered)
        verify_transport(admin, public, clients, registered, draft, password, sql)
        verify_receiving(admin, public, clients, registered, draft, password, sql)
        verify_delivery(admin, public, clients, registered, draft, password, sql)
        assert public.call("GET", public_path + token) == {**verified, "status": "delivered"}
        assert public.call("GET", public_path + registered["registration_number"]) == {**verified, "status": "delivered"}
        verify_reports(admin, public, clients, registered)
        verify_team(admin, public, clients, password, sql)
        admin.call("PATCH", "admin/accounts/" + uid, 204, {"roles": ["owner"], "active": False})
        owner.call("GET", path, 401)
        owner.call("POST", "auth/login", 401, {"username": "user-owner", "password": password, "role": "owner"})
        admin.call("PATCH", "admin/accounts/" + uid, 204, {"roles": ["owner"], "active": True})
        owner.login("user-owner", password, "owner")
        driver, driver_id, _ = clients["driver"]
        admin.call("PATCH", "admin/accounts/" + driver_id, 204, {"roles": ["transport"], "active": True})
        assert (
            sql(
                "SELECT details->'current'->'roles'->>0 FROM access_events WHERE action='account.access_changed' ORDER BY id DESC LIMIT 1"
            )
            == "transport"
        )
        driver.call("GET", "me", 401)
        driver.call("POST", "auth/login", 401, {"username": "user-driver", "password": password, "role": "driver"})
        driver.call("GET", "me", 401)
        driver.login("user-driver", password, "transport")
        assert driver.call("GET", "me")["roles"] == ["transport"]
        extra = Client(base)
        extra.login("user-owner", password, "owner")
        new_password = secrets.token_urlsafe(24)
        owner.call("POST", "auth/password", 204, {"current_password": password, "new_password": new_password})
        extra.call("GET", path, 401)
        owner.login("user-owner", new_password, "owner")
        owner.call("POST", "auth/logout", 204)
        owner.call("GET", path, 401)
        for _ in range(12):
            public.call("POST", "auth/login", 401, {"username": "missing-user", "password": "incorrect", "role": "driver"})
        public.call("POST", "auth/login", 429, {"username": "missing-user", "password": "incorrect", "role": "driver"})
        print(
            "Passed: all ten roles, anonymous access, organization isolation, grants, revocation, audit and restart.",
            flush=True,
        )
        if "--browser" in sys.argv:
            subprocess.run(
                ["npm", "run", "test:e2e", "--", "workspace.spec.ts"],
                check=True,
                cwd=ROOT / "frontend",
                env={
                    **os.environ,
                    "CHEMTRACK_TEST_URL": base,
                    "CHEMTRACK_TEST_ADMIN": "test-admin",
                    "CHEMTRACK_TEST_QR": token,
                    "CHEMTRACK_TEST_NUMBER": registered["registration_number"],
                    "CHEMTRACK_TEST_PASSWORD": password,
                },
            )
    finally:
        subprocess.run(
            ["docker", "rm", "-f", container],
            check=False,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        command(*db, "dropdb", "-U", "postgres", "--if-exists", database)


if __name__ == "__main__":
    verify()
