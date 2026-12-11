"""Track suspensions that a carrier manager may reverse."""
from alembic import op

revision = "0010_carrier_suspension"
down_revision = "0009_team_managers"


def upgrade():
    op.execute("""ALTER TABLE accounts ADD COLUMN carrier_suspended boolean NOT NULL DEFAULT false
        CHECK (NOT carrier_suspended OR NOT active)""")
