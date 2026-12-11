"""Driver reports and safety response areas for the local pilot."""
from alembic import op

revision = "0014_trip_incidents"
down_revision = "0013_public_verification"


def upgrade():
    op.execute("""
        CREATE TABLE safety_response_areas (
            origin text PRIMARY KEY CHECK (origin IN ('sohar_port','sohar_free_zone')),
            organization_id uuid NOT NULL REFERENCES organizations(id)
        );
        CREATE TABLE trip_incidents (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            shipment_id uuid NOT NULL REFERENCES trips(shipment_id),
            reporter_id uuid NOT NULL REFERENCES accounts(id),
            request_id uuid NOT NULL,
            description text NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 1000),
            reported_at timestamptz NOT NULL DEFAULT now(),
            status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed','escalated')),
            reviewer_id uuid REFERENCES accounts(id),
            reviewed_at timestamptz,
            note text CHECK (length(trim(note)) BETWEEN 1 AND 1000),
            UNIQUE(shipment_id, reporter_id, request_id),
            CHECK ((status='open' AND reviewer_id IS NULL AND reviewed_at IS NULL AND note IS NULL)
                OR (status<>'open' AND reviewer_id IS NOT NULL AND reviewed_at IS NOT NULL AND note IS NOT NULL))
        );
        CREATE INDEX trip_incidents_queue ON trip_incidents(status,reported_at);
    """)
