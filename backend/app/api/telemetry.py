from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Header

from ..telemetry import service
from ..telemetry.models import GPSMessage
from .dependencies import Database
from .transport import Carrier, Driver

router = APIRouter(tags=["GPS telemetry"])


@router.post("/telemetry/gps")
def record(message: GPSMessage, user: Driver, db: Database,
           x_chemtrack_device_token: Annotated[str, Header(min_length=1, max_length=256)],
           x_chemtrack_simulated_trip: Annotated[UUID | None, Header()] = None):
    return service.ingest(db, user, message, x_chemtrack_device_token, x_chemtrack_simulated_trip)


@router.get("/transport/fleet/{shipment_id}/gps")
def fleet_position(shipment_id: UUID, user: Carrier, db: Database):
    return service.position(db, user, shipment_id, fleet=True)


@router.get("/transport/trips/{shipment_id}/gps")
def driver_position(shipment_id: UUID, user: Driver, db: Database):
    return service.position(db, user, shipment_id, fleet=False)
