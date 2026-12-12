"""Manual stop and resume events share the existing per-trip sequence."""
from alembic import op

revision = "0023_trip_stops"
down_revision = "0022_departure_checklist"


def upgrade():
    op.execute("""
        ALTER TABLE trip_events
          DROP CONSTRAINT trip_events_kind_check,
          ADD CONSTRAINT trip_events_kind_check CHECK
            (kind IN ('assigned','started','checkpoint','completed','stopped','resumed')),
          ADD COLUMN stop_reason text,
          ADD CONSTRAINT trip_stop_reason CHECK (
            (kind='stopped' AND stop_reason IS NOT NULL AND length(trim(stop_reason)) BETWEEN 1 AND 160)
            OR (kind <> 'stopped' AND stop_reason IS NULL)
          )
    """)
