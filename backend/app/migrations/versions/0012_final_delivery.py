"""Reserve a received shipment for its named recipient and post the final issue once."""
from alembic import op

revision = "0012_final_delivery"
down_revision = "0011_warehouse_inventory"


def upgrade():
    op.execute("""
        CREATE TABLE final_deliveries (
            shipment_id uuid PRIMARY KEY REFERENCES shipments(id),
            recipient_id uuid NOT NULL REFERENCES organizations(id),
            requested_by uuid NOT NULL REFERENCES accounts(id),
            requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
            released_by uuid REFERENCES accounts(id), released_at timestamptz,
            confirmed_by uuid REFERENCES accounts(id), confirmed_at timestamptz,
            CHECK ((released_at IS NULL) = (released_by IS NULL)),
            CHECK ((confirmed_at IS NULL) = (confirmed_by IS NULL)),
            CHECK (confirmed_at IS NULL OR released_at IS NOT NULL)
        );
        CREATE INDEX final_deliveries_by_recipient ON final_deliveries(recipient_id, released_at);
        CREATE OR REPLACE VIEW warehouse_inventory_movements AS
            SELECT id AS shipment_id, registration_number, warehouse_id, material_id, quantity_kg,
                   received_at AS moved_at, received_by AS employee_id,
                   'receipt'::text AS kind, 0::numeric AS reserved_delta_kg
            FROM shipments WHERE received_at IS NOT NULL
            UNION ALL
            SELECT s.id,s.registration_number,s.warehouse_id,s.material_id,0::numeric(8,3),
                   d.released_at,d.released_by,'release',s.quantity_kg
            FROM final_deliveries d JOIN shipments s ON s.id=d.shipment_id WHERE d.released_at IS NOT NULL
            UNION ALL
            SELECT s.id,s.registration_number,s.warehouse_id,s.material_id,(-s.quantity_kg)::numeric(8,3),
                   d.confirmed_at,d.confirmed_by,'delivery',-s.quantity_kg
            FROM final_deliveries d JOIN shipments s ON s.id=d.shipment_id WHERE d.confirmed_at IS NOT NULL;
    """)
