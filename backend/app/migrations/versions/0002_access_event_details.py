"""Retain the previous and new grants on access administration events."""

from alembic import op

revision = "0002_access_event_details"
down_revision = "0001_access"


def upgrade():
    op.execute("ALTER TABLE access_events ADD COLUMN details jsonb NOT NULL DEFAULT '{}'::jsonb")
