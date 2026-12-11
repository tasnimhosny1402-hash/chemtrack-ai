from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request
from pydantic import StringConstraints

from ..access.identity import Identity, Input, record_event
from ..access.policy import Permission
from ..registration import service
from .dependencies import Database, require

router = APIRouter(prefix="/shipments", tags=["Shipment registration"])
Reader = Annotated[Identity, Depends(require(Permission.READ_SHIPMENTS))]
Creator = Annotated[Identity, Depends(require(Permission.CREATE_SHIPMENTS))]


class Draft(Input):
    reference: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]


@router.get("")
def list_shipments(user: Reader, db: Database):
    return db.execute(
        f"""SELECT {service.COLUMNS} FROM shipments
                         WHERE organization_id = %s ORDER BY created_at DESC, id""",
        (user.organization_id,),
    ).fetchall()


@router.get("/directory")
def registration_directory(user: Reader, db: Database, request: Request):
    return {
        **service.directory(db, user.organization_id),
        "sample_data": request.app.state.settings.sample_registration,
    }


@router.get("/highlight")
def highlighted_shipment(user: Reader, db: Database):
    return db.execute(
        """SELECT id, reference, registration_number, status, return_reason FROM shipments
           WHERE organization_id=%s
           ORDER BY (status='returned') DESC, created_at DESC, id LIMIT 1""",
        (user.organization_id,),
    ).fetchone()


@router.get("/{shipment_id}")
def read_shipment(shipment_id: UUID, user: Reader, db: Database):
    return service.lookup(db, user.organization_id, shipment_id)


@router.post("", status_code=201)
def create_shipment(data: Draft, user: Creator, db: Database):
    row = db.execute(
        f"""INSERT INTO shipments(reference, organization_id, created_by)
                        VALUES (%s, %s, %s) RETURNING {service.COLUMNS}""",
        (data.reference, user.organization_id, user.id),
    ).fetchone()
    record_event(db, user.id, user.organization_id, "shipment.draft_created", row["id"])
    return row


@router.put("/{shipment_id}/registration")
def save_registration(
    shipment_id: UUID,
    data: service.Registration,
    user: Annotated[Identity, Depends(require(Permission.EDIT_SHIPMENTS))],
    db: Database,
):
    return service.save(db, user, shipment_id, data)


@router.post("/{shipment_id}/submit")
def submit_registration(
    shipment_id: UUID,
    data: service.Revision,
    user: Annotated[Identity, Depends(require(Permission.SUBMIT_SHIPMENTS))],
    db: Database,
):
    return service.submit(db, user, shipment_id, data)
