from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from ..access.identity import Identity, Input
from ..access.policy import Permission
from ..receiving import service
from ..registration.service import Key
from .dependencies import Database, require

router = APIRouter(tags=["Warehouse receiving"])
Administrator = Annotated[Identity, Depends(require(Permission.MANAGE_ACCESS))]
Receiver = Annotated[Identity, Depends(require(Permission.RECEIVE_SHIPMENT))]


class Assignment(Input):
    previous: Key | None
    warehouse_id: Key | None


@router.put("/admin/accounts/{account_id}/warehouse", status_code=204)
def assign(account_id: UUID, data: Assignment, user: Administrator, db: Database):
    service.assign(db, user, account_id, data.previous, data.warehouse_id)


@router.get("/warehouse/inbound")
def inbound(user: Receiver, db: Database):
    return service.inbound(db, user)


@router.get("/warehouse/inbound/{shipment_id}")
def detail(shipment_id: UUID, user: Receiver, db: Database):
    return service.inbound(db, user, shipment_id)


@router.post("/warehouse/inbound/{shipment_id}/receive")
def receive(shipment_id: UUID, user: Receiver, db: Database):
    return service.receive(db, user, shipment_id)
