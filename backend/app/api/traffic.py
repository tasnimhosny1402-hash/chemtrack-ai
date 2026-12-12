"""Authenticated, single-record roadside checks. Keep identifiers out of API URLs."""
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from pydantic import StringConstraints

from ..access.identity import Identity, Input, record_event
from ..access.policy import Permission
from ..registration.traffic import inspect_shipment
from .dependencies import Database, require

router = APIRouter(prefix="/traffic", tags=["Traffic police"])
Officer = Annotated[Identity, Depends(require(Permission.VERIFY_TRAFFIC))]
Number = Annotated[str, StringConstraints(pattern=r"^[Cc][Tt]-[0-9]{4}-[0-9]{5,19}$")]


class Lookup(Input):
    key: Number | UUID


@router.post("/verify")
def verify(data: Lookup, user: Officer, db: Database):
    result = inspect_shipment(db, user, data.key)
    if result is None:
        # Return normally to commit the audit entry without revealing whether a shipment exists.
        record_event(db, user.id, user.organization_id, "traffic.not_found", user.id,
                     {"method": "qr" if isinstance(data.key, UUID) else "number"})
        return JSONResponse({"detail": "Shipment unavailable"}, status_code=404)
    return result
