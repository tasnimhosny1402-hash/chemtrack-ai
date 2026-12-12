from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from ..access import driver_credentials, team
from ..access.identity import Identity, Input, NewPassword, Username
from ..access.policy import Permission, Role
from ..registration.service import Key
from .dependencies import Database, require

router = APIRouter(prefix="/team", tags=["Organization team"])
Manager = Annotated[Identity, Depends(require(Permission.MANAGE_TEAM))]


class Member(Input):
    username: Username
    password: NewPassword
    role: Role
    driver_id: Key | None = None


class DriverLink(Input):
    driver_id: Key


@router.get("")
def directory(user: Manager, db: Database):
    return team.directory(db, user)


@router.post("/accounts", status_code=201)
def create(data: Member, user: Manager, db: Database):
    return team.add(db, user, data)


@router.put("/accounts/{account_id}/driver", status_code=204)
def bind(account_id: UUID, data: DriverLink, user: Manager, db: Database):
    org, _, _ = team.context(db, user)
    if org["kind"] != "carrier":
        raise HTTPException(403, "Carrier manager required")
    team.bind_driver(db, user, account_id, data.driver_id)


class DriverStatus(Input):
    active: bool


@router.put("/drivers/{account_id}/status", status_code=204)
def update_driver_status(account_id: UUID, data: DriverStatus, user: Manager, db: Database):
    team.set_driver_active(db, user, account_id, data.active)


@router.get("/drivers/{account_id}/credentials")
def credentials(account_id: UUID, user: Manager, db: Database):
    return driver_credentials.profile(db, user, account_id)


@router.put("/drivers/{account_id}/credentials", status_code=204)
def approve_credentials(account_id: UUID, data: driver_credentials.Approval, user: Manager, db: Database):
    driver_credentials.approve(db, user, account_id, data)
