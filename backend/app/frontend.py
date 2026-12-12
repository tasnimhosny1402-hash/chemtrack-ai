"""Serve the shared static UI, keeping session data out of HTML and shared caches."""
import re
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.gzip import GZipMiddleware


# Only immutable Angular output names. Images copied from public/ can change in place.
FINGERPRINT = re.compile(r"(?:main|chunk|styles)-[\w-]{8}\.(?:js|css)|media/[\w-]+-[\w-]{8}\.woff2?")


class Assets(StaticFiles):
    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        if FINGERPRINT.fullmatch(path):
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return response


def mount_frontend(app: FastAPI, root: Path):
    # The local build uses a single entry. Hermes builds additional HTML with
    # route-specific hints. Verification and mobile maps never preload a session.
    index = root / "index.html"
    home = root / "home.html"
    workspace = root / "workspace.html"
    # URL paths select static JS hints only. Angular and the API still enforce access.
    sections = {
        "reports": root / "reports.html",
        "fleet": root / "trips.html",
        "trips": root / "trips.html",
    }

    @app.get("/", include_in_schema=False)
    def landing_page():
        return FileResponse(home if home.is_file() else index)

    @app.get("/verify/{page:path}", include_in_schema=False)
    @app.get("/verify", include_in_schema=False)
    def public_verification_page():
        return FileResponse(index, headers={
            "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store",
        })

    @app.get("/mobile-map", include_in_schema=False)
    def mobile_map():
        return FileResponse(index)

    @app.get("/workspace/{page:path}", include_in_schema=False)
    @app.get("/workspace", include_in_schema=False)
    def workspace_page(request: Request):
        page = request.path_params.get("page", "")
        section = "reports" if page.startswith("reports/") else page
        shell = sections.get(section, workspace)
        return FileResponse(shell if shell.is_file() else index)

    app.mount("/", GZipMiddleware(Assets(directory=root, html=True), minimum_size=1024, compresslevel=4))
