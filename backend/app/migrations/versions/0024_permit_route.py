"""Keep the approved itinerary on the permit. Earlier permits have no itinerary."""
from alembic import op

revision = "0024_permit_route"
down_revision = "0023_trip_stops"


def upgrade():
    op.execute("""
        ALTER TABLE shipments
          ADD COLUMN approved_route jsonb,
          ADD CONSTRAINT permit_route_requires_permit CHECK (
            approved_route IS NULL OR
            (permit_number IS NOT NULL AND jsonb_typeof(approved_route) = 'object')
          )
    """)
