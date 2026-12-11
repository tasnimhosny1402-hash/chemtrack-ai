from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from ..access.identity import Identity
from ..access.policy import Permission
from ..registration import customs
from ..registration.service import Revision
from .dependencies import Database, require

router = APIRouter(prefix="/customs/permits", tags=["Transport permits"])
Issuer = Annotated[Identity, Depends(require(Permission.ISSUE_PERMIT))]


@router.get("")
def list_permits(user: Issuer, db: Database):
    return customs.approved_shipments(db, user)


@router.post("/{shipment_id}")
def issue_permit(shipment_id: UUID, data: Revision, user: Issuer, db: Database):
    return customs.issue_permit(db, user, shipment_id, data.version)
