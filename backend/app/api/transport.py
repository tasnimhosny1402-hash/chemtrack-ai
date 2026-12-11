from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import Field, StringConstraints

from ..access.identity import Identity, Input
from ..access.policy import Permission
from ..registration.service import Revision
from ..transport import fleet, service
from .dependencies import Database, require

router = APIRouter(tags=["Transport"])
Administrator = Annotated[Identity, Depends(require(Permission.MANAGE_ACCESS))]
Carrier = Annotated[Identity, Depends(require(Permission.MANAGE_FLEET))]
Driver = Annotated[Identity, Depends(require(Permission.DRIVE_TRIP))]


class Links(Input):
    version: Annotated[int, Field(ge=0)]
    organization_id: UUID | None
    drivers: dict[str, UUID]


class CheckpointLocation(Input):
    latitude: Annotated[float, Field(ge=-90, le=90, allow_inf_nan=False)]
    longitude: Annotated[float, Field(ge=-180, le=180, allow_inf_nan=False)]


class Progress(Revision):
    location: CheckpointLocation | None = None
    kind: Literal["started", "checkpoint", "completed"]
    checkpoint: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)] | None
    ) = None


@router.get("/admin/fleet-links")
def fleet_links(user: Administrator, db: Database):
    return fleet.directory(db)


@router.put("/admin/fleet-links/{carrier_id}", status_code=204)
def configure_fleet(carrier_id: str, data: Links, user: Administrator, db: Database):
    fleet.configure(db, user, carrier_id, data)


@router.get("/transport/fleet")
def carrier_shipments(user: Carrier, db: Database):
    return service.records(db, user, fleet=True)


@router.get("/transport/fleet/active-trip")
def carrier_active_trip(user: Carrier, db: Database):
    return service.active_trip(db, user)


@router.get("/transport/fleet/{shipment_id}")
def carrier_trip(shipment_id: UUID, user: Carrier, db: Database, request: Request):
    trip = service.records(db, user, fleet=True, shipment_id=shipment_id)
    return {**trip, "maps_browser_key": request.app.state.settings.maps_browser_key}


@router.post("/transport/fleet/{shipment_id}/assign", status_code=204)
def assign(shipment_id: UUID, user: Carrier, db: Database):
    service.dispatch(db, user, shipment_id)


@router.get("/transport/trips")
def driver_trips(user: Driver, db: Database):
    return service.records(db, user, fleet=False)


@router.get("/transport/trips/{shipment_id}")
def driver_trip(shipment_id: UUID, user: Driver, db: Database, request: Request):
    trip = service.records(db, user, fleet=False, shipment_id=shipment_id)
    return {**trip, "maps_browser_key": request.app.state.settings.maps_browser_key}


@router.post("/transport/trips/{shipment_id}/events", status_code=204)
def record_progress(shipment_id: UUID, data: Progress, user: Driver, db: Database):
    if (data.kind == "checkpoint") != (data.checkpoint is not None):
        raise HTTPException(422, "Specify a checkpoint name only when recording a checkpoint")
    if data.location is not None and data.kind != "checkpoint":
        raise HTTPException(422, "Only checkpoints can have a location")
    service.progress(db, user, shipment_id, data)
