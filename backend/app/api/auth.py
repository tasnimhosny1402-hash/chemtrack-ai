from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import Field, SecretStr

from ..access.identity import (
    Input,
    NewPassword,
    Username,
    digest,
    hasher,
    issue_session,
    record_event,
    verify_password,
)
from ..access.policy import Role
from .dependencies import Database, User

router = APIRouter(tags=["Identity"])
COOKIE = "chemtrack_session"


class Login(Input):
    role: Role
    username: Username
    password: Annotated[SecretStr, Field(min_length=1, max_length=128)]


class ChangePassword(Input):
    current_password: Annotated[SecretStr, Field(min_length=1, max_length=128)]
    new_password: NewPassword


def check_attempts(db, username, address):
    db.execute("DELETE FROM login_windows WHERE expires_at <= now()")
    limited = False
    for category, value, limit in (("address", address, 120), ("login", username, 12)):
        key = category + ":" + digest(value).hex()
        row = db.execute(
            """
            INSERT INTO login_windows VALUES (%s, 1, now() + interval '15 minutes')
            ON CONFLICT (bucket) DO UPDATE SET attempts = login_windows.attempts + 1
            RETURNING attempts
        """,
            (key,),
        ).fetchone()
        limited |= row["attempts"] > limit
    db.commit()  # Failed logins must consume the allowance too.
    if limited:
        raise HTTPException(429, "Too many attempts. Try again later.", headers={"Retry-After": "900"})


@router.get("/auth/roles")
def login_roles() -> list[Role]:
    return list(Role)


@router.post("/auth/login", status_code=204)
def login(data: Login, request: Request, response: Response, db: Database):
    check_attempts(db, data.username, request.client.host if request.client else "unknown")
    account = db.execute(
        """SELECT a.id, a.active, a.password_hash,
                  EXISTS (SELECT 1 FROM account_roles r WHERE r.account_id = a.id AND r.role = %s) AS has_role
           FROM accounts a WHERE a.username = %s FOR SHARE""",
        (data.role.value, data.username),
    ).fetchone()
    encoded = account["password_hash"] if account and account["active"] else None
    if not verify_password(encoded, data.password.get_secret_value()) or not account or not account["has_role"]:
        raise HTTPException(401, "Invalid role or credentials")
    db.execute("DELETE FROM login_windows WHERE bucket = %s", ("login:" + digest(data.username).hex(),))
    previous = request.cookies.get(COOKIE)
    if previous:
        db.execute("DELETE FROM access_sessions WHERE digest = %s", (digest(previous),))
    response.set_cookie(
        COOKIE,
        issue_session(db, account["id"]),
        httponly=True,
        secure=request.app.state.settings.secure_cookies,
        samesite="strict",
        path="/api",
        max_age=int(timedelta(hours=8).total_seconds()),
    )


@router.get("/me")
def me(user: User):
    return user


@router.post("/auth/logout", status_code=204)
def logout(request: Request, response: Response, db: Database):
    db.execute("DELETE FROM access_sessions WHERE digest = %s", (digest(request.cookies.get(COOKIE, "")),))
    response.delete_cookie(
        COOKIE,
        path="/api",
        httponly=True,
        samesite="strict",
        secure=request.app.state.settings.secure_cookies,
    )


@router.post("/auth/password", status_code=204)
def change_password(data: ChangePassword, user: User, request: Request, response: Response, db: Database):
    check_attempts(db, user.username, request.client.host if request.client else "unknown")
    current = db.execute(
        "SELECT password_hash FROM accounts WHERE id = %s AND active FOR UPDATE", (user.id,)
    ).fetchone()
    if not current or not verify_password(current["password_hash"], data.current_password.get_secret_value()):
        raise HTTPException(403, "Current password is incorrect")
    db.execute(
        "UPDATE accounts SET password_hash = %s WHERE id = %s", (hasher.hash(data.new_password), user.id)
    )
    db.execute("DELETE FROM access_sessions WHERE account_id = %s", (user.id,))
    record_event(db, user.id, user.organization_id, "account.password_changed", user.id)
    response.delete_cookie(
        COOKIE,
        path="/api",
        httponly=True,
        samesite="strict",
        secure=request.app.state.settings.secure_cookies,
    )
