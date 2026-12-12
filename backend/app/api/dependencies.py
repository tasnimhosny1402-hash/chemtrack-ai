from typing import Annotated

from fastapi import Depends, HTTPException, Request
from psycopg import Connection

from ..access.identity import Identity, get_identity
from ..access.policy import Permission
from ..db.postgres import connect


def database(request: Request):
    with connect(request.app.state.settings.database_password_file) as connection:
        yield connection


Database = Annotated[Connection, Depends(database, scope="function")]


def session_token(request: Request) -> str:
    token = request.cookies.get("chemtrack_session")
    if not token:
        raise HTTPException(401, "Sign in required")
    return token


# Reject guests before opening a database connection for the session check.
def current_user(token: Annotated[str, Depends(session_token)], db: Database) -> Identity:
    user = get_identity(db, token)
    if user is None:
        raise HTTPException(401, "Sign in required")
    return user


User = Annotated[Identity, Depends(current_user)]


def require(permission: Permission):
    def check(user: User) -> Identity:
        if permission not in user.permissions:
            raise HTTPException(403, "Permission denied")
        return user

    return check
