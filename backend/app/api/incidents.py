from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import StringConstraints

from ..access.identity import Identity, Input, record_event
from ..access.policy import Permission
from ..ai.brief import Brief, Language
from ..incidents import briefing, service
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


class BriefRequest(Input):
    language: Language
    excerpt: Note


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
def incident(incident_id: UUID, user: Officer, db: Database, request: Request):
    row = service.detail(db, user, incident_id)
    row["brief_preview"] = briefing.preview(row) if request.app.state.settings.openai_api_key else None
    return row


@router.post("/safety/incidents/{incident_id}/brief")
def create_brief(incident_id: UUID, data: BriefRequest, user: Officer, db: Database, request: Request) -> Brief:
    return briefing.generate(db, user, incident_id, data, request.app.state.settings)


@router.get("/safety/incidents/{incident_id}/sheets/{sheet_id}")
def safety_sheet(incident_id: UUID, sheet_id: UUID, user: Officer, db: Database):
    return service.safety_sheet(db, user, incident_id, sheet_id)


@router.post("/safety/incidents/{incident_id}/review", status_code=204)
def review(incident_id: UUID, data: Decision, user: Officer, db: Database):
    service.review(db, user, incident_id, data)


AreaKind = Literal["safety", "environment"]


@router.get("/admin/{kind}-areas")
def areas(kind: AreaKind, user: Admin, db: Database):
    return db.execute("SELECT origin,organization_id FROM response_areas WHERE kind=%s ORDER BY origin",
                      (kind,)).fetchall()


@router.put("/admin/{kind}-areas/{origin}", status_code=204)
def assign_area(kind: AreaKind, origin: Origin, data: AreaAssignment, user: Admin, db: Database):
    db.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (f"{kind}-area:{origin}",))
    row = db.execute("SELECT organization_id FROM response_areas WHERE kind=%s AND origin=%s FOR UPDATE",
                     (kind, origin)).fetchone()
    current = row["organization_id"] if row else None
    if current == data.organization_id:
        return
    if current != data.previous:
        raise HTTPException(409, "Response area changed. Refresh and try again.")
    if data.organization_id is None:
        db.execute("DELETE FROM response_areas WHERE kind=%s AND origin=%s", (kind, origin))
    else:
        if not db.execute("SELECT 1 FROM organizations WHERE id=%s AND kind=%s",
                          (data.organization_id, kind)).fetchone():
            raise HTTPException(422, "Choose an organization of the required type")
        db.execute("""INSERT INTO response_areas(kind,origin,organization_id) VALUES(%s,%s,%s)
                      ON CONFLICT(kind,origin) DO UPDATE SET organization_id=excluded.organization_id""",
                   (kind, origin, data.organization_id))
    record_event(db, user.id, user.organization_id, kind + ".area_changed", data.organization_id or current,
                 {"origin": origin, **data.model_dump(mode="json")})
