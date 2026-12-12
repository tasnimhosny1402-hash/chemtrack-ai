"""The same domain readers serve each workspace page and the Safety Agent."""
from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import StringConstraints

from ..access.identity import Identity, Input, get_identity, record_event
from ..access.policy import Permission
from ..ai import advisor
from ..ai.brief import BriefUnavailable
from ..incidents import environment, service as incidents
from ..transport import service as transport
from .dependencies import Database, require

router = APIRouter(prefix="/advisor", tags=["AI Safety Agent"])
Member = Annotated[Identity, Depends(require(Permission.ASK_ADVISOR))]


class Question(Input):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


def sources(user):
    # Do not infer safety access from fleet visibility or from a client-provided role.
    for permission, page in (
        (Permission.REVIEW_INCIDENT, "incidents"), (Permission.ASSESS_ENVIRONMENT, "assessments"),
        (Permission.DRIVE_TRIP, "trips"), (Permission.MANAGE_FLEET, "fleet"),
    ):
        if permission in user.permissions:
            return page
    raise HTTPException(403, "No advisor scope")


@router.get("")
def contexts(user: Member, db: Database):
    page = sources(user)
    if page == "incidents":
        rows = incidents.queue(db, user)
    elif page == "assessments":
        rows = environment.queue(db, user)
    else:
        rows = transport.records(db, user, fleet=page == "fleet")
    return {"page": page, "records": [
        {"id": r["id"], "shipment": r["registration_number"],
         "at": r.get("reported_at") or r.get("escalated_at")} for r in rows
    ]}


def evidence(db, user, page, target):
    if page in ("incidents", "assessments"):
        safety = page == "incidents"
        row = (incidents if safety else environment).detail(db, user, target)
        assessment = row["assessment"]
        facts = {"assessment": None if not assessment else {
            "state": assessment["outcome"], "at": assessment["recorded_at"]}}
        if safety:
            facts.update(status={"state": row["status"]}, reported={"at": row["reported_at"]},
                         material={"en": row["material_en"], "ar": row["material_ar"]},
                         sheet={"value": row["sheet_version"], "id": row["sheet_id"]} if row["sheet_id"] else None)
        else:
            facts.update(escalated={"at": row["escalated_at"]},
                         status={"state": assessment["outcome"] if assessment else "awaiting_assessment"})
        return facts
    row = transport.records(db, user, fleet=page == "fleet", shipment_id=target)
    checkpoint = next((e for e in reversed(row["events"]) if e["kind"] == "checkpoint"), None)
    return {"status": {"state": row["status"] or "ready"}, "permit": {"value": row["permit_number"]},
            "destination": {"ar": row["warehouse_ar"], "en": row["warehouse_en"]},
            "checkpoint": {"at": checkpoint["recorded_at"]} if checkpoint else None}


@router.post("/{target}")
def ask(target: UUID, data: Question, user: Member, db: Database, request: Request):
    page = sources(user)
    settings = request.app.state.settings
    facts = evidence(db, user, page, target)
    matched = advisor.retrieve(data.question, facts)
    if not matched:
        return {"state": "unsupported", "items": []}
    question, fields = matched
    if not settings.openai_api_key:
        raise HTTPException(503, "Advisor unavailable")
    record_event(db, user.id, user.organization_id, "advisor.requested", target,
                 {"source": page, "fields": fields, "model": settings.openai_model})
    db.commit()
    try:
        chosen = advisor.select(settings, question, fields, facts)
    except BriefUnavailable:
        raise HTTPException(503, "Advisor unavailable") from None
    if not chosen:
        return {"state": "unsupported", "items": []}
    # Recheck the session and read fresh values after the remote call.
    current = get_identity(db, request.cookies.get("chemtrack_session", ""))
    if not current or current.id != user.id or Permission.ASK_ADVISOR not in current.permissions or sources(current) != page:
        raise HTTPException(403, "Permission changed")
    facts = evidence(db, current, page, target)
    return {"state": "answered", "checked_at": datetime.now(timezone.utc),
            "items": [{"key": k, "fact": facts[k]} for k in chosen]}
