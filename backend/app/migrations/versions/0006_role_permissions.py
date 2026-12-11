"""Persist administrator overrides for each operational role."""
from alembic import op

revision = "0006_role_permissions"
down_revision = "0005_customs_returns"


def upgrade():
    op.execute("""
        CREATE TABLE role_permission_settings (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            role text NOT NULL UNIQUE CHECK (role <> 'admin'),
            disabled text[] NOT NULL DEFAULT '{}',
            version integer NOT NULL DEFAULT 0 CHECK (version >= 0)
        )
    """)


def downgrade():
    op.execute("DROP TABLE role_permission_settings")
