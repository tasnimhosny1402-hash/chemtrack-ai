from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import StringConstraints

from ..access.identity import Identity, Input, record_event
from ..access.policy import Permission
from ..incidents import service
from ..registration.service import Origin
from .dependencies import Database, require

router = APIRouter(tags=["Trip incidents"])
Driver = Annotated[Identity, Depends(require(Permission.REPORT_INCIDENT))]
Officer = Annotated[Identity, Depends(require(Permission.REVIEW_INCIDENT))]
Admin = Annotated[Identity, Depends(require(Permission.MANAGE_ACCESS))]
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class Report(Input):
    request_id: UUID
    description: Note


class Decision(Input):
    status: Literal["closed", "escalated"]
    note: Note


class AreaAssignment(Input):
    previous: UUID | None
    organization_id: UUID | None


@router.post("/transport/trips/{shipment_id}/incidents", status_code=201)
def report(shipment_id: UUID, data: Report, user: Driver, db: Database):
    return service.report(db, user, shipment_id, data)


@router.get("/safety/incidents")
def queue(user: Officer, db: Database):
    return service.queue(db, user)


@router.get("/safety/incidents/{incident_id}")
def incident(incident_id: UUID, user: Officer, db: Database):
    return service.detail(db, user, incident_id)


@router.post("/safety/incidents/{incident_id}/review", status_code=204)
def review(incident_id: UUID, data: Decision, user: Officer, db: Database):
    service.review(db, user, incident_id, data)


@router.get("/admin/safety-areas")
def areas(user: Admin, db: Database):
    return db.execute("SELECT origin,organization_id FROM safety_response_areas ORDER BY origin").fetchall()


@router.put("/admin/safety-areas/{origin}", status_code=204)
def assign_area(origin: Origin, data: AreaAssignment, user: Admin, db: Database):
    # Include the first assignment in concurrency control when no row exists yet.
    db.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", ("safety-area:" + origin,))
    row = db.execute("SELECT organization_id FROM safety_response_areas WHERE origin=%s FOR UPDATE", (origin,)).fetchone()
    current = row["organization_id"] if row else None
    if current == data.organization_id:
        return
    if current != data.previous:
        raise HTTPException(409, "Response area changed. Refresh and try again.")
    if data.organization_id is None:
        db.execute("DELETE FROM safety_response_areas WHERE origin=%s", (origin,))
    else:
        if not db.execute("SELECT 1 FROM organizations WHERE id=%s AND kind='safety'", (data.organization_id,)).fetchone():
            raise HTTPException(422, "Choose a safety organization")
        db.execute("""INSERT INTO safety_response_areas(origin,organization_id) VALUES(%s,%s)
                      ON CONFLICT(origin) DO UPDATE SET organization_id=excluded.organization_id""",
                   (origin, data.organization_id))
    record_event(db, user.id, user.organization_id, "safety.area_changed", data.organization_id or current,
                 {"origin": origin, **data.model_dump(mode="json")})
