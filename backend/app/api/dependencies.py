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


def current_user(request: Request, db: Database) -> Identity:
    token = request.cookies.get("chemtrack_session")
    user = get_identity(db, token) if token else None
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
