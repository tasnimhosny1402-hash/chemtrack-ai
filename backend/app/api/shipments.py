from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import StringConstraints

from ..access.identity import Identity, Input, record_event
from ..access.policy import Permission
from .dependencies import Database, require

router = APIRouter(prefix="/shipments", tags=["Shipment drafts"])
Reader = Annotated[Identity, Depends(require(Permission.READ_SHIPMENTS))]
Creator = Annotated[Identity, Depends(require(Permission.CREATE_SHIPMENTS))]


class Draft(Input):
    reference: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]


@router.get("")
def list_shipments(user: Reader, db: Database):
    return db.execute(
        """SELECT id, reference, status, created_at FROM shipments
                         WHERE organization_id = %s ORDER BY created_at DESC, id""",
        (user.organization_id,),
    ).fetchall()


@router.get("/{shipment_id}")
def read_shipment(shipment_id: UUID, user: Reader, db: Database):
    row = db.execute(
        """SELECT id, reference, status, created_at FROM shipments
                        WHERE id = %s AND organization_id = %s""",
        (shipment_id, user.organization_id),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Shipment not found")
    return row


@router.post("", status_code=201)
def create_shipment(data: Draft, user: Creator, db: Database):
    row = db.execute(
        """INSERT INTO shipments(reference, organization_id, created_by)
                        VALUES (%s, %s, %s) RETURNING id, reference, status, created_at""",
        (data.reference, user.organization_id, user.id),
    ).fetchone()
    record_event(db, user.id, user.organization_id, "shipment.draft_created", row["id"])
    return row
