"""Foreground location observations from assigned drivers."""
from alembic import op

revision = "0019_phone_locations"
down_revision = "0018_vehicle_gps"


def upgrade():
    op.execute("""
        CREATE TABLE phone_locations (
            shipment_id uuid NOT NULL REFERENCES trips(shipment_id),
            message_id uuid NOT NULL,
            captured_at timestamptz NOT NULL,
            received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
            lat double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
            lng double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
            PRIMARY KEY (shipment_id, message_id)
        );
        CREATE INDEX phone_locations_time ON phone_locations(shipment_id,captured_at DESC,received_at DESC);

        CREATE VIEW trip_gps_observations AS
            SELECT shipment_id, captured_at, received_at, lat, lng, NULL::double precision AS course_deg,
                   true AS fix, false AS simulated, 'phone'::text AS source FROM phone_locations
            UNION ALL
            SELECT m.shipment_id,m.captured_at,m.received_at,m.lat,m.lng,m.course_deg,m.fix,d.simulated,'device'
            FROM gps_messages m JOIN gps_devices d ON m.device_id=d.id
            WHERE NOT EXISTS (SELECT 1 FROM phone_locations p WHERE p.shipment_id=m.shipment_id);
    """)
