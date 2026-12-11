"""Give existing and future shipments independent random public verification tokens."""
from alembic import op

revision = "0013_public_verification"
down_revision = "0012_final_delivery"


def upgrade():
    op.execute("""ALTER TABLE shipments ADD COLUMN verification_token uuid NOT NULL
                  DEFAULT gen_random_uuid() UNIQUE""")
