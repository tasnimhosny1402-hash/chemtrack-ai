from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import StringConstraints

from ..access.identity import Identity, Input
from ..access.policy import Permission
from ..incidents import environment
from .dependencies import Database, require

router = APIRouter(prefix="/environment/incidents", tags=["Environmental assessments"])
Reviewer = Annotated[Identity, Depends(require(Permission.ASSESS_ENVIRONMENT))]


class Assessment(Input):
    outcome: Literal["none_observed", "possible", "observed"]
    findings: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


@router.get("")
def cases(user: Reviewer, db: Database):
    return environment.queue(db, user)


@router.get("/{incident_id}")
def case(incident_id: UUID, user: Reviewer, db: Database):
    return environment.detail(db, user, incident_id)


@router.post("/{incident_id}/assessment", status_code=204)
def record(incident_id: UUID, data: Assessment, user: Reviewer, db: Database):
    environment.assess(db, user, incident_id, data)
