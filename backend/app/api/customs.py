from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from ..access.identity import Identity, record_event
from ..access.policy import Permission
from ..registration.service import Revision
from .dependencies import Database, require

router = APIRouter(prefix="/customs/queue", tags=["Customs review"])
Reviewer = Annotated[Identity, Depends(require(Permission.REVIEW_CUSTOMS))]
Approver = Annotated[Identity, Depends(require(Permission.APPROVE_CUSTOMS))]
# Both routes resolve scope using current assignments, including sessions created before a change.
SCOPED = """FROM shipments s
            JOIN customs_jurisdictions j ON j.origin=s.origin AND j.account_id=%s
            JOIN accounts a ON a.id=j.account_id AND a.active"""


@router.get("")
def queue(user: Reviewer, db: Database):
    return db.execute(
        f"""SELECT s.id, s.version, s.registration_number, s.reference, s.origin, s.quantity_kg,
                   s.submitted_at, o.name AS importer, e.details->'registry' AS evidence
            {SCOPED}
            JOIN organizations o ON o.id=s.organization_id
            JOIN access_events e ON e.target_id=s.id AND e.action='shipment.submitted'
            WHERE s.status='pending_customs' ORDER BY s.submitted_at, s.id""",
        (user.id,),
    ).fetchall()


@router.post("/{shipment_id}/approve", status_code=204)
def approve(shipment_id: UUID, data: Revision, user: Approver, db: Database):
    row = db.execute(
        f"""SELECT s.status, s.version, s.origin, s.registration_number {SCOPED}
            WHERE s.id=%s AND s.status IN ('pending_customs','customs_approved')
            FOR SHARE OF a,j FOR UPDATE OF s""",
        (user.id, shipment_id),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Customs case not found")
    if row["status"] != "pending_customs" or row["version"] != data.version:
        raise HTTPException(409, "Case changed. Refresh the queue.")
    db.execute("UPDATE shipments SET status='customs_approved', version=version+1 WHERE id=%s", (shipment_id,))
    record_event(db, user.id, user.organization_id, "shipment.customs_approved", shipment_id,
                 {**row, "previous_status": row["status"], "status": "customs_approved", "version": data.version + 1})
