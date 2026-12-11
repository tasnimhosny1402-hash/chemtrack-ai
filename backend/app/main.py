from functools import partial

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from .api.health import health_router
from .core.config import Settings
from .db.postgres import database_is_ready


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_environment()
    app = FastAPI(title="ChemTrack API", docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None)
    probe = partial(database_is_ready, settings.database_password_file)
    app.include_router(health_router(probe), prefix="/api")
    if settings.frontend_directory.is_dir():
        app.mount("/", StaticFiles(directory=settings.frontend_directory, html=True), name="frontend")
    return app


app = create_app()
