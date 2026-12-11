"""Expose each confirmed warehouse receipt as a single inbound movement."""
from alembic import op

revision = "0011_warehouse_inventory"
down_revision = "0010_carrier_suspension"


def upgrade():
    op.execute("""
        CREATE INDEX shipments_received_material ON shipments(warehouse_id, material_id, received_at DESC)
            WHERE received_at IS NOT NULL;
        CREATE VIEW warehouse_inventory_movements AS
            SELECT id AS shipment_id, registration_number, warehouse_id, material_id, quantity_kg,
                   received_at AS moved_at, received_by AS employee_id
            FROM shipments WHERE received_at IS NOT NULL;
    """)
