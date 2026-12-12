"""Add an independent, per-officer traffic inspection scope."""
from alembic import op

revision = "0020_traffic_checks"
down_revision = "0019_phone_locations"


def upgrade():
    op.execute("""
        ALTER TABLE organizations DROP CONSTRAINT organizations_kind_check,
          ADD CONSTRAINT organizations_kind_check CHECK (kind IN
          ('platform','importer','carrier','warehouse','recipient','customs','environment','safety','traffic'));
        ALTER TABLE account_roles DROP CONSTRAINT account_roles_role_check,
          ADD CONSTRAINT account_roles_role_check CHECK (role IN
          ('admin','owner','transport','driver','warehouse','recipient','customs','env','safety','traffic'));
        CREATE TABLE traffic_jurisdictions (
            account_id uuid NOT NULL REFERENCES accounts(id),
            origin text NOT NULL CHECK (origin IN ('sohar_port','sohar_free_zone')),
            PRIMARY KEY (account_id, origin)
        );
    """)
