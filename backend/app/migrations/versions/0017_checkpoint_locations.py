"""Optional coordinates for driver-reported checkpoints."""
from alembic import op

revision = "0017_checkpoint_locations"
down_revision = "0016_material_sds"


def upgrade():
    op.execute("""
        ALTER TABLE trip_events
        ADD COLUMN latitude double precision,
        ADD COLUMN longitude double precision,
        ADD CONSTRAINT checkpoint_location CHECK (
            (latitude IS NULL AND longitude IS NULL) OR
            (kind = 'checkpoint' AND latitude IS NOT NULL AND longitude IS NOT NULL AND
             latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
        )
    """)
