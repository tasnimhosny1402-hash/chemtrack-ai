"""Versioned importer drafts and the registration reference directory."""

from alembic import op

revision = "0003_shipment_registration"
down_revision = "0002_access_event_details"


def upgrade():
    op.execute("""
        CREATE TABLE importer_licenses (
            organization_id uuid PRIMARY KEY REFERENCES organizations(id),
            number text UNIQUE NOT NULL, expires_on date NOT NULL
        );
        CREATE TABLE materials (
            id text PRIMARY KEY, name_en text NOT NULL, name_ar text NOT NULL,
            un_number text NOT NULL, hazard_class text NOT NULL, packing_group text NOT NULL
        );
        CREATE TABLE warehouses (
            id text PRIMARY KEY, name_en text NOT NULL, name_ar text NOT NULL,
            location_en text NOT NULL, location_ar text NOT NULL, classes text[] NOT NULL,
            license text NOT NULL, expires_on date NOT NULL
        );
        CREATE TABLE carriers (
            id text PRIMARY KEY, name_en text NOT NULL, name_ar text NOT NULL,
            license text NOT NULL, expires_on date NOT NULL
        );
        CREATE TABLE vehicles (
            id text PRIMARY KEY, name_en text NOT NULL, name_ar text NOT NULL,
            carrier_id text NOT NULL REFERENCES carriers(id), capacity_kg integer NOT NULL CHECK (capacity_kg > 0),
            expires_on date NOT NULL
        );
        CREATE TABLE drivers (
            id text PRIMARY KEY, name_en text NOT NULL, name_ar text NOT NULL,
            carrier_id text NOT NULL REFERENCES carriers(id), certificate text NOT NULL, expires_on date NOT NULL
        );
        CREATE SEQUENCE shipment_registration_seq START WITH 10000;
        ALTER TABLE shipments DROP CONSTRAINT shipments_status_check,
            ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0),
            ADD COLUMN material_id text REFERENCES materials(id),
            ADD COLUMN warehouse_id text REFERENCES warehouses(id),
            ADD COLUMN carrier_id text REFERENCES carriers(id),
            ADD COLUMN vehicle_id text REFERENCES vehicles(id),
            ADD COLUMN driver_id text REFERENCES drivers(id),
            ADD COLUMN origin text CHECK (origin IN ('sohar_port','sohar_free_zone')),
            ADD COLUMN quantity_kg numeric(8,3) CHECK (quantity_kg BETWEEN 1 AND 30000),
            ADD COLUMN registration_number text UNIQUE,
            ADD COLUMN submitted_at timestamptz,
            ADD CONSTRAINT shipments_registration_state CHECK (
                (status='draft' AND submitted_at IS NULL AND registration_number IS NULL)
                OR (status='pending_customs' AND submitted_at IS NOT NULL AND registration_number IS NOT NULL
                    AND material_id IS NOT NULL AND warehouse_id IS NOT NULL AND carrier_id IS NOT NULL
                    AND vehicle_id IS NOT NULL AND driver_id IS NOT NULL AND origin IS NOT NULL AND quantity_kg IS NOT NULL)
            );
    """)
