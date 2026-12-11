from hashlib import sha256
from secrets import token_urlsafe
from typing import Annotated
from uuid import UUID

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from .role_permissions import settings_for
from .policy import Permission, Role

hasher = PasswordHasher()
_dummy_hash = hasher.hash(token_urlsafe(32))
Username = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        to_lower=True,
        min_length=3,
        max_length=80,
        pattern=r"^[a-zA-Z0-9][a-zA-Z0-9._@+-]*$",
    ),
]
NewPassword = Annotated[str, Field(min_length=8, max_length=128)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Identity(BaseModel):
    id: UUID
    username: str
    organization_id: UUID
    organization: str
    roles: list[Role]
    permissions: list[Permission]


def verify_password(encoded: str | None, password: str) -> bool:
    try:
        return hasher.verify(encoded or _dummy_hash, password) and encoded is not None
    except VerifyMismatchError:
        return False


def digest(value: str) -> bytes:
    return sha256(value.encode()).digest()


def issue_session(db, account_id: UUID) -> str:
    token = token_urlsafe(32)
    db.execute("DELETE FROM access_sessions WHERE expires_at <= now()")
    db.execute(
        """INSERT INTO access_sessions(digest, account_id, expires_at)
                  VALUES (%s, %s, now() + interval '8 hours')""",
        (digest(token), account_id),
    )
    return token


def get_identity(db, token: str) -> Identity | None:
    row = db.execute(
        """
        SELECT a.id, a.username, o.id AS organization_id, o.name AS organization,
               ARRAY(SELECT role FROM account_roles WHERE account_id = a.id ORDER BY role) AS roles
        FROM access_sessions s JOIN accounts a ON a.id = s.account_id
        JOIN organizations o ON o.id = a.organization_id
        WHERE s.digest = %s AND s.expires_at > now() AND a.active
    """,
        (digest(token),),
    ).fetchone()
    if not row:
        return None
    policies = settings_for(db, row["roles"])
    granted = {permission for policy in policies.values() for permission in policy["enabled"]}
    return Identity(**row, permissions=sorted(granted))


def record_event(
    db, actor_id: UUID, organization_id: UUID, action: str, target_id: UUID, details: dict | None = None
):
    db.execute(
        """INSERT INTO access_events(actor_id, organization_id, action, target_id, details)
                  VALUES (%s, %s, %s, %s, %s)""",
        (actor_id, organization_id, action, target_id, Jsonb(details or {})),
    )
