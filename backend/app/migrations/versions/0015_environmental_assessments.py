"""Independent environmental jurisdictions and a signed assessment per escalation."""
from alembic import op

revision = "0015_environmental_assessments"
down_revision = "0014_trip_incidents"


def upgrade():
    op.execute("""
        ALTER TABLE safety_response_areas RENAME TO response_areas;
        ALTER TABLE response_areas ADD COLUMN kind text NOT NULL DEFAULT 'safety'
            CHECK (kind IN ('safety','environment'));
        ALTER TABLE response_areas DROP CONSTRAINT safety_response_areas_pkey,
            ADD PRIMARY KEY (kind,origin), ALTER COLUMN kind DROP DEFAULT;

        CREATE TABLE environmental_assessments (
            incident_id uuid PRIMARY KEY REFERENCES trip_incidents(id),
            outcome text NOT NULL CHECK (outcome IN ('none_observed','possible','observed')),
            findings text NOT NULL CHECK (length(trim(findings)) BETWEEN 1 AND 2000),
            reviewer_id uuid NOT NULL REFERENCES accounts(id),
            organization_id uuid NOT NULL REFERENCES organizations(id),
            recorded_at timestamptz NOT NULL DEFAULT now()
        );
    """)
