"""Route submitted shipments to officers explicitly assigned to their origin."""

from alembic import op

revision = "0004_customs_queue"
down_revision = "0003_shipment_registration"


def upgrade():
    op.execute("""
        CREATE TABLE customs_jurisdictions (
            account_id uuid NOT NULL REFERENCES accounts(id),
            origin text NOT NULL CHECK (origin IN ('sohar_port','sohar_free_zone')),
            PRIMARY KEY (account_id, origin)
        );
        ALTER TABLE shipments DROP CONSTRAINT shipments_registration_state,
            ADD CONSTRAINT shipments_registration_state CHECK (
                (status='draft' AND submitted_at IS NULL AND registration_number IS NULL)
                OR (status IN ('pending_customs','customs_approved') AND submitted_at IS NOT NULL
                    AND registration_number IS NOT NULL AND material_id IS NOT NULL AND warehouse_id IS NOT NULL
                    AND carrier_id IS NOT NULL AND vehicle_id IS NOT NULL AND driver_id IS NOT NULL
                    AND origin IS NOT NULL AND quantity_kg IS NOT NULL)
            );
        CREATE INDEX customs_pending_by_origin ON shipments(origin, submitted_at, id)
            WHERE status='pending_customs';
        CREATE INDEX shipment_submission_evidence ON access_events(target_id)
            WHERE action='shipment.submitted';
    """)
