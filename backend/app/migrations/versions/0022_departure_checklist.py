"""Keep the signed-off checklist on its start event. Older trips have no attestation."""
from alembic import op

revision = "0022_departure_checklist"
down_revision = "0021_driver_credentials"


def upgrade():
    op.execute("""
        ALTER TABLE trip_events ADD COLUMN checklist jsonb,
        ADD CONSTRAINT trip_start_checklist CHECK (
            checklist IS NULL OR (
              kind='started' AND
              checklist='{"rested": true,"vehicle_checked": true,"load_secured": true,"documents_match": true}'::jsonb
            )
        );
    """)
