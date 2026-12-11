"""Local identity, organization membership, audit and private shipment drafts."""

from alembic import op

revision = "0001_access"
down_revision = None


def upgrade():
    op.execute("""
        CREATE TABLE organizations (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            name text UNIQUE NOT NULL,
            kind text NOT NULL CHECK (kind IN ('platform','importer','carrier','warehouse','recipient','customs','environment','safety'))
        );
        CREATE TABLE accounts (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            username text UNIQUE NOT NULL CHECK (username = lower(username)),
            password_hash text NOT NULL,
            organization_id uuid NOT NULL REFERENCES organizations(id),
            active boolean NOT NULL DEFAULT true
        );
        CREATE TABLE account_roles (
            account_id uuid NOT NULL REFERENCES accounts(id),
            role text NOT NULL CHECK (role IN ('admin','owner','transport','driver','warehouse','recipient','customs','env','safety')),
            PRIMARY KEY (account_id, role)
        );
        CREATE TABLE access_sessions (
            digest bytea PRIMARY KEY,
            account_id uuid NOT NULL REFERENCES accounts(id),
            expires_at timestamptz NOT NULL
        );
        CREATE INDEX access_sessions_expiry ON access_sessions(expires_at);
        CREATE INDEX access_sessions_account ON access_sessions(account_id);
        CREATE TABLE login_windows (
            bucket text PRIMARY KEY,
            attempts integer NOT NULL,
            expires_at timestamptz NOT NULL
        );
        CREATE TABLE shipments (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id uuid NOT NULL REFERENCES organizations(id),
            reference text NOT NULL,
            created_by uuid NOT NULL REFERENCES accounts(id),
            created_at timestamptz NOT NULL DEFAULT now(),
            status text NOT NULL DEFAULT 'draft' CHECK (status = 'draft')
        );
        CREATE INDEX shipments_by_owner ON shipments(organization_id, created_at DESC);
        CREATE TABLE access_events (
            id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            occurred_at timestamptz NOT NULL DEFAULT now(),
            actor_id uuid NOT NULL REFERENCES accounts(id),
            organization_id uuid NOT NULL REFERENCES organizations(id),
            action text NOT NULL,
            target_id uuid NOT NULL
        );
    """)
