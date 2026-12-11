"""Editable subsets of the catalog's scoped, implemented grants."""
from .catalog import permissions
from .policy import Permission, Role

READ_REQUIRED = {
    Role.OWNER: Permission.READ_SHIPMENTS,
    Role.CUSTOMS: Permission.REVIEW_CUSTOMS,
}


def settings_for(db, roles):
    rows = db.execute(
        "SELECT role, disabled, version FROM role_permission_settings WHERE role = ANY(%s)",
        (list(roles),),
    ).fetchall()
    overrides = {row["role"]: row for row in rows}
    settings = {}
    for role in roles:
        override = overrides.get(role, {})
        enabled = permissions([role]).difference(override.get("disabled", []))
        settings[role] = {
            "enabled": sorted(enabled),
            "version": override.get("version", 0),
            "requires_read": READ_REQUIRED.get(role),
        }
    return settings
