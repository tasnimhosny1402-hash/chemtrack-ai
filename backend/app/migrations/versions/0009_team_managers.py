"""Enable explicit, organization-scoped account provisioning."""
from alembic import op

revision = "0009_team_managers"
down_revision = "0008_warehouse_receipts"


def upgrade():
    op.execute("ALTER TABLE accounts ADD COLUMN team_manager boolean NOT NULL DEFAULT false")
