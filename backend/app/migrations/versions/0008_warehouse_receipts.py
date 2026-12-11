"""Facility assignments and recorded warehouse handoffs."""
from alembic import op

revision = "0008_warehouse_receipts"
down_revision = "0007_assigned_trips"


def upgrade():
    op.execute("""
        CREATE TABLE warehouse_assignments (
            account_id uuid PRIMARY KEY REFERENCES accounts(id),
            warehouse_id text NOT NULL REFERENCES warehouses(id)
        );
        ALTER TABLE shipments
            ADD COLUMN received_at timestamptz,
            ADD COLUMN received_by uuid REFERENCES accounts(id),
            ADD CONSTRAINT shipment_receipt_complete CHECK (
                (received_at IS NULL AND received_by IS NULL) OR
                (received_at IS NOT NULL AND received_by IS NOT NULL AND permit_number IS NOT NULL)
            );
        CREATE INDEX shipments_by_destination ON shipments(warehouse_id) WHERE permit_number IS NOT NULL;
    """)
