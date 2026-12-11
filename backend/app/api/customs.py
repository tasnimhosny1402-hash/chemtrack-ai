from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import StringConstraints

from ..access.identity import Identity, record_event
from ..access.policy import Permission
from ..registration.service import Revision
from .dependencies import Database, require

router = APIRouter(prefix="/customs/queue", tags=["Customs review"])
Reviewer = Annotated[Identity, Depends(require(Permission.REVIEW_CUSTOMS))]
Approver = Annotated[Identity, Depends(require(Permission.APPROVE_CUSTOMS))]
Returner = Annotated[Identity, Depends(require(Permission.RETURN_CUSTOMS))]
# All routes resolve scope using current assignments, including sessions created before a change.
SCOPED = """FROM shipments s
            JOIN customs_jurisdictions j ON j.origin=s.origin AND j.account_id=%s
            JOIN accounts a ON a.id=j.account_id AND a.active"""


PENDING_CASES = f"""SELECT s.id, s.version, s.registration_number, s.reference, s.origin, s.quantity_kg,
                   s.submitted_at, o.name AS importer, e.details->'registry' AS evidence
            {SCOPED}
            JOIN organizations o ON o.id=s.organization_id
            JOIN access_events e ON e.target_id=s.id AND e.action='shipment.submitted'
                                AND e.details->>'revision'=(s.version-1)::text
            WHERE s.status='pending_customs'"""


@router.get("")
def queue(user: Reviewer, db: Database):
    return db.execute(PENDING_CASES + " ORDER BY s.submitted_at, s.id", (user.id,)).fetchall()


@router.get("/{shipment_id}")
def read_case(shipment_id: UUID, user: Reviewer, db: Database):
    case = db.execute(PENDING_CASES + " AND s.id=%s", (user.id, shipment_id)).fetchone()
    if case is None:
        raise HTTPException(404, "Customs case not found")
    return case


class ReturnRequest(Revision):
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


def record_decision(db, user, shipment_id, version, *, reason=None):
    row = db.execute(
        f"""SELECT s.status, s.version, s.origin, s.registration_number {SCOPED}
            WHERE s.id=%s AND s.status <> 'draft'
            FOR SHARE OF a,j FOR UPDATE OF s""",
        (user.id, shipment_id),
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Customs case not found")
    if row["status"] != "pending_customs" or row["version"] != version:
        raise HTTPException(409, "Case changed. Refresh the queue.")
    status = "returned" if reason is not None else "customs_approved"
    db.execute("UPDATE shipments SET status=%s, return_reason=%s, version=version+1 WHERE id=%s",
               (status, reason, shipment_id))
    details = {**row, "previous_status": row["status"], "status": status, "version": version + 1}
    if reason is not None:
        details["reason"] = reason
    record_event(db, user.id, user.organization_id, "shipment." + status, shipment_id, details)


@router.post("/{shipment_id}/approve", status_code=204)
def approve(shipment_id: UUID, data: Revision, user: Approver, db: Database):
    record_decision(db, user, shipment_id, data.version)


@router.post("/{shipment_id}/return", status_code=204)
def return_for_correction(shipment_id: UUID, data: ReturnRequest, user: Returner, db: Database):
    record_decision(db, user, shipment_id, data.version, reason=data.reason)
