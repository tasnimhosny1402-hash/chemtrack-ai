"""Record one transport permit per approved shipment."""
from alembic import op

revision = "0006_transport_permits"
down_revision = "0005_customs_returns"


def upgrade():
    op.execute("""
        ALTER TABLE shipments
            ADD COLUMN permit_number text UNIQUE,
            ADD COLUMN permit_issued_at timestamptz,
            ADD COLUMN permit_issued_by uuid REFERENCES accounts(id),
            ADD CONSTRAINT shipments_permit_complete CHECK (
                (permit_number IS NULL AND permit_issued_at IS NULL AND permit_issued_by IS NULL)
                OR (status = 'customs_approved' AND permit_number IS NOT NULL
                    AND permit_issued_at IS NOT NULL AND permit_issued_by IS NOT NULL)
            );
    """)
