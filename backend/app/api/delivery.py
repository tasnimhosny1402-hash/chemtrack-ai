from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from ..access.identity import Identity, Input
from ..access.policy import Permission
from ..delivery import service
from .dependencies import Database, require

router = APIRouter(tags=["Final delivery"])
Owner = Annotated[Identity, Depends(require(Permission.REQUEST_DELIVERY))]
Warehouse = Annotated[Identity, Depends(require(Permission.RELEASE_STOCK))]
Recipient = Annotated[Identity, Depends(require(Permission.CONFIRM_DELIVERY))]


class DeliveryRequest(Input):
    recipient_id: UUID


@router.get("/delivery/recipients")
def recipients(user: Owner, db: Database):
    return service.recipients(db)


@router.get("/delivery/orders/{shipment_id}")
def order(shipment_id: UUID, user: Owner, db: Database):
    return service.records(db, user, "owner", shipment_id)


@router.post("/delivery/orders/{shipment_id}")
def request_delivery(shipment_id: UUID, data: DeliveryRequest, user: Owner, db: Database):
    return service.request_delivery(db, user, shipment_id, data.recipient_id)


@router.get("/warehouse/releases")
def releases(user: Warehouse, db: Database):
    return service.records(db, user, "warehouse")


@router.get("/warehouse/releases/{shipment_id}")
def release_details(shipment_id: UUID, user: Warehouse, db: Database):
    return service.records(db, user, "warehouse", shipment_id)


@router.post("/warehouse/releases/{shipment_id}/release")
def release(shipment_id: UUID, user: Warehouse, db: Database):
    return service.release(db, user, shipment_id)


@router.get("/recipient/deliveries")
def deliveries(user: Recipient, db: Database):
    return service.records(db, user, "recipient")


@router.get("/recipient/deliveries/{shipment_id}")
def recipient_details(shipment_id: UUID, user: Recipient, db: Database):
    return service.records(db, user, "recipient", shipment_id)


@router.post("/recipient/deliveries/{shipment_id}/confirm")
def confirm(shipment_id: UUID, user: Recipient, db: Database):
    return service.confirm(db, user, shipment_id)
