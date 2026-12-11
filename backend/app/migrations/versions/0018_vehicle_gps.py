"""Registered vehicle devices and trip-scoped GPS observations."""
from alembic import op

revision = "0018_vehicle_gps"
down_revision = "0017_checkpoint_locations"


def upgrade():
    op.execute("""
        CREATE TABLE gps_devices (
            id text PRIMARY KEY,
            vehicle_id text NOT NULL REFERENCES vehicles(id),
            token_hash bytea NOT NULL,
            simulated boolean NOT NULL DEFAULT false
        );
        CREATE TABLE gps_messages (
            device_id text NOT NULL REFERENCES gps_devices(id),
            message_id uuid NOT NULL,
            shipment_id uuid NOT NULL REFERENCES trips(shipment_id),
            captured_at timestamptz NOT NULL,
            received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
            fix boolean NOT NULL,
            lat double precision,
            lng double precision,
            speed_kmh double precision CHECK (speed_kmh >= 0),
            course_deg double precision CHECK (course_deg >= 0 AND course_deg < 360),
            PRIMARY KEY(device_id, message_id),
            CHECK (fix = (lat IS NOT NULL) AND fix = (lng IS NOT NULL)),
            CHECK (lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180)
        );
        CREATE INDEX gps_trip_time ON gps_messages(shipment_id,captured_at DESC,received_at DESC);
        CREATE INDEX gps_trip_fix ON gps_messages(shipment_id,captured_at DESC,received_at DESC) WHERE fix;
    """)
