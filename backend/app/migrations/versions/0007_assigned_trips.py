"""Bind registry records to workspace identities and persist trip assignments and progress."""
from alembic import op

revision = "0007_assigned_trips"
down_revision = "0006_transport_permits"


def upgrade():
    op.execute("""
        CREATE TABLE carrier_links (
            carrier_id text PRIMARY KEY REFERENCES carriers(id),
            organization_id uuid UNIQUE REFERENCES organizations(id),
            version integer NOT NULL
        );
        CREATE TABLE driver_links (
            driver_id text PRIMARY KEY REFERENCES drivers(id),
            account_id uuid UNIQUE NOT NULL REFERENCES accounts(id)
        );
        CREATE TABLE trips (
            shipment_id uuid PRIMARY KEY REFERENCES shipments(id),
            organization_id uuid NOT NULL REFERENCES organizations(id),
            driver_account_id uuid NOT NULL REFERENCES accounts(id),
            status text NOT NULL CHECK (status IN ('assigned','started','completed')),
            version integer NOT NULL DEFAULT 1
        );
        CREATE INDEX trips_by_driver ON trips(driver_account_id);
        CREATE INDEX trips_by_carrier ON trips(organization_id);
        CREATE INDEX shipments_ready_for_transport ON shipments(carrier_id) WHERE permit_number IS NOT NULL;
        CREATE TABLE trip_events (
            shipment_id uuid NOT NULL REFERENCES trips(shipment_id),
            version integer NOT NULL,
            kind text NOT NULL CHECK (kind IN ('assigned','started','checkpoint','completed')),
            checkpoint text,
            actor_id uuid NOT NULL REFERENCES accounts(id),
            recorded_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (shipment_id,version)
        );
    """)
