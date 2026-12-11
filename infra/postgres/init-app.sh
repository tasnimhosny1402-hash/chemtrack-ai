#!/bin/sh
set -eu

APP_PASSWORD="$(cat /run/secrets/app_password)"
export APP_PASSWORD
psql --set ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv app_password APP_PASSWORD
CREATE ROLE chemtrack_app LOGIN PASSWORD :'app_password';
ALTER DATABASE chemtrack OWNER TO chemtrack_app;
SQL
