from collections.abc import Callable

from fastapi import APIRouter, HTTPException


def health_router(database_ready: Callable[[], bool]) -> APIRouter:
    router = APIRouter(prefix="/health", tags=["health"])

    @router.get("/live")
    def liveness() -> dict[str, str]:
        return {"status": "alive"}

    @router.get("/ready")
    def readiness() -> dict[str, str]:
        if not database_ready():
            raise HTTPException(status_code=503, detail="Database unavailable")
        return {"status": "ready"}

    return router
