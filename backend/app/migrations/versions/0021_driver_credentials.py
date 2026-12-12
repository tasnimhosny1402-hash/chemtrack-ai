"""Carrier attestations are private to the organization, driver and account combination."""
from alembic import op

revision = "0021_driver_credentials"
down_revision = "0020_traffic_checks"


def upgrade():
    op.execute("""
        CREATE TABLE driver_credentials (
            organization_id uuid NOT NULL REFERENCES organizations(id),
            driver_id text NOT NULL REFERENCES drivers(id),
            account_id uuid NOT NULL REFERENCES accounts(id),
            license_number text NOT NULL CHECK (length(trim(license_number)) BETWEEN 1 AND 64),
            license_expiry date NOT NULL,
            eligibility_expiry date NOT NULL,
            material_ids text[] NOT NULL,
            approved_by uuid NOT NULL REFERENCES accounts(id),
            approved_at timestamptz NOT NULL DEFAULT now(),
            version integer NOT NULL DEFAULT 1 CHECK (version > 0),
            PRIMARY KEY (organization_id, driver_id, account_id)
        );
    """)
