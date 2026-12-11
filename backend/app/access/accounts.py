from uuid import UUID

from .identity import hasher, record_event
from .policy import ORGANIZATION_ROLES, TEAM_MANAGER_ROLES, Role


def validate_roles(kind: str, roles: set[Role]):
    if not roles or not roles <= ORGANIZATION_ROLES.get(kind, set()):
        raise ValueError("Choose roles belonging to the organization type")


def set_roles(db, account_id: UUID, roles: set[Role]):
    db.execute("DELETE FROM account_roles WHERE account_id = %s", (account_id,))
    for role in sorted(roles):
        db.execute("INSERT INTO account_roles VALUES (%s, %s)", (account_id, role.value))


def create_account(db, username: str, password: str, organization: dict, roles: set[Role], actor=None, *, team_manager=False):
    validate_roles(organization["kind"], roles)
    if team_manager and not roles & TEAM_MANAGER_ROLES:
        raise ValueError("Choose an organization supervisor")
    row = db.execute(
        """INSERT INTO accounts(username, password_hash, organization_id, team_manager) VALUES (%s, %s, %s, %s)
                        RETURNING id""",
        (username, hasher.hash(password), organization["id"], team_manager),
    ).fetchone()
    set_roles(db, row["id"], roles)
    record_event(
        db,
        actor.id if actor else row["id"],
        actor.organization_id if actor else organization["id"],
        "account.created" if actor else "admin.bootstrapped",
        row["id"],
        {"organization_id": str(organization["id"]), "roles": sorted(roles), "team_manager": team_manager},
    )
    return row
