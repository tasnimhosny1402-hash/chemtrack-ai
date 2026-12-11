"""Allow an importer to correct a returned registration under its original number."""

from alembic import op

revision = "0005_customs_returns"
down_revision = "0004_customs_queue"


def upgrade():
    op.execute("""
        ALTER TABLE shipments
          ADD COLUMN return_reason text,
          DROP CONSTRAINT shipments_registration_state,
          ADD CONSTRAINT shipments_registration_state CHECK (
            (status='draft' AND submitted_at IS NULL AND registration_number IS NULL)
            OR (status IN ('returned','pending_customs','customs_approved')
                AND submitted_at IS NOT NULL AND registration_number IS NOT NULL)
          ),
          ADD CONSTRAINT shipments_submitted_fields CHECK (
            status NOT IN ('pending_customs','customs_approved')
            OR (material_id IS NOT NULL AND warehouse_id IS NOT NULL AND carrier_id IS NOT NULL
                AND vehicle_id IS NOT NULL AND driver_id IS NOT NULL AND origin IS NOT NULL AND quantity_kg IS NOT NULL)
          ),
          ADD CONSTRAINT shipments_return_reason CHECK (
            (status='returned' AND return_reason IS NOT NULL AND length(trim(return_reason)) BETWEEN 1 AND 1000)
            OR (status<>'returned' AND return_reason IS NULL)
          );
    """)
