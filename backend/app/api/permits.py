from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import Field, StringConstraints

from ..access.identity import Identity, Input
from ..access.policy import Permission
from ..registration import customs
from ..registration.service import Revision
from .dependencies import Database, require

router = APIRouter(prefix="/customs/permits", tags=["Transport permits"])
Issuer = Annotated[Identity, Depends(require(Permission.ISSUE_PERMIT))]


class ApprovedRoute(Input):
    description: Annotated[str, StringConstraints(
        strip_whitespace=True, min_length=1, max_length=300, pattern=r"^[^\p{Cc}]+$"
    )]
    checkpoints: list[Annotated[str, StringConstraints(
        strip_whitespace=True, min_length=1, max_length=100, pattern=r"^[^\p{Cc}]+$"
    )]] = Field(default_factory=list, max_length=20)


class PermitIssue(Revision):
    approved_route: ApprovedRoute | None = None


@router.get("")
def list_permits(user: Issuer, db: Database):
    return customs.approved_shipments(db, user)


@router.post("/{shipment_id}")
def issue_permit(shipment_id: UUID, data: PermitIssue, user: Issuer, db: Database):
    route = data.approved_route.model_dump() if data.approved_route else None
    return customs.issue_permit(db, user, shipment_id, data.version, route)
