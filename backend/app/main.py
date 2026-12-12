from contextlib import asynccontextmanager
from functools import partial

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .api import admin, advisor, auth, customs, delivery, environment, incidents, permits, receiving, reports, shipments, team, telemetry, traffic, transport, verification
from .api.health import health_router
from .core.config import Settings
from .db.migrate import migrate
from .db.postgres import database_is_ready


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_environment()

    @asynccontextmanager
    async def lifespan(app):
        migrate(settings.database_password_file, settings.sample_registration)
        yield

    app = FastAPI(
        title="ChemTrack API",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        redoc_url=None,
        lifespan=lifespan,
    )
    app.state.settings = settings

    @app.middleware("http")
    async def private_api(request: Request, call_next):
        if not request.url.path.startswith("/api/"):
            return await call_next(request)
        # JSON clients must opt in. Cross-origin browser requests cannot supply this
        # header without a successful CORS preflight. The API only serves same-origin clients.
        if (
            request.method in {"POST", "PATCH", "PUT", "DELETE"}
            and request.headers.get("X-ChemTrack-Request") != "1"
        ):
            return JSONResponse(
                {"detail": "Missing request header"}, status_code=403, headers={"Cache-Control": "no-store"}
            )
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        # Pydantic error input can contain credentials.
        return JSONResponse(
            {"detail": [{"loc": err["loc"], "msg": err["msg"]} for err in exc.errors()]}, status_code=422
        )

    probe = partial(database_is_ready, settings.database_password_file)
    for router in (health_router(probe), auth.router, admin.router, advisor.router, shipments.router, customs.router, permits.router, transport.router, incidents.router, environment.router, reports.router, receiving.router, delivery.router, team.router, telemetry.router, traffic.router, verification.router):
        app.include_router(router, prefix="/api")

    if settings.frontend_directory.is_dir():

        @app.get("/verify/{page:path}", include_in_schema=False)
        @app.get("/verify", include_in_schema=False)
        def public_verification_page():
            return FileResponse(settings.frontend_directory / "index.html", headers={
                "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store",
            })

        @app.get("/mobile-map", include_in_schema=False)
        @app.get("/workspace/{page:path}", include_in_schema=False)
        @app.get("/workspace", include_in_schema=False)
        def workspace():
            return FileResponse(settings.frontend_directory / "index.html")

        app.mount("/", StaticFiles(directory=settings.frontend_directory, html=True), name="frontend")
    return app


app = create_app()
