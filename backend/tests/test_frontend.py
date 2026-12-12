"""Performance regressions must not make session or QR data cacheable."""
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


class FrontendTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        for page in ("index", "workspace", "reports", "trips", "home"):
            (self.root / (page + ".html")).write_text(page)
        self.client = TestClient(create_app(Settings(
            database_password_file=self.root / "unused", frontend_directory=self.root,
        )))
        self.addCleanup(self.client.close)

    def test_entry_selection_and_local_fallback(self):
        for path, page in [
            ("/", "home"), ("/workspace", "workspace"), ("/workspace/tour", "workspace"),
            ("/workspace/fleet", "trips"), ("/workspace/trips", "trips"),
            ("/workspace/fleet/123", "workspace"), ("/workspace/reports/safety", "reports"),
            ("/mobile-map", "index"), ("/verify/123", "index"),
        ]:
            response = self.client.get(path)
            self.assertEqual(response.text, page)
            self.assertNotIn("immutable", response.headers.get("cache-control", ""))
        self.assertEqual(self.client.get("/verify/123").headers["cache-control"], "no-store")
        (self.root / "workspace.html").unlink()
        self.assertEqual(self.client.get("/workspace/tour").text, "index")

    def test_static_caching_and_compression(self):
        for name in ["chunk-B0_a-1aB.js", "styles-12345678.css", "plain.js"]:
            body = "/* frontend */" * 200
            (self.root / name).write_text(body)
            response = self.client.get("/" + name, headers={"accept-encoding": "gzip"})
            self.assertEqual(response.text, body)
            self.assertEqual(response.headers["content-encoding"], "gzip")
            self.assertIn("Accept-Encoding", response.headers["vary"])
            self.assertEqual("immutable" in response.headers.get("cache-control", ""), name != "plain.js")
            raw = self.client.get("/" + name, headers={"accept-encoding": "identity"})
            self.assertNotIn("content-encoding", raw.headers)
            self.assertEqual(raw.text, body)

    def test_guest_check_is_private_and_needs_no_database(self):
        with patch("app.api.dependencies.connect") as db:
            response = self.client.get("/api/me")
            self.assertEqual(response.status_code, 401)
            self.assertEqual(response.headers["cache-control"], "no-store")
            db.assert_not_called()
