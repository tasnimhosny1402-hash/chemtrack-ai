"""Versioned safety data sheets in the material register."""
from alembic import op

revision = "0016_material_sds"
down_revision = "0015_environmental_assessments"


def upgrade():
    op.execute("""
        CREATE TABLE material_safety_sheets (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            material_id text NOT NULL REFERENCES materials(id),
            revision integer NOT NULL CHECK (revision > 0),
            version text NOT NULL CHECK (length(trim(version)) > 0),
            publisher text NOT NULL CHECK (length(trim(publisher)) > 0),
            training boolean NOT NULL,
            sections jsonb NOT NULL CHECK (jsonb_typeof(sections) = 'array' AND jsonb_array_length(sections) > 0),
            UNIQUE (material_id, revision)
        )
    """)
