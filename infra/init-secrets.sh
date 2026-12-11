#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
mkdir -p .secrets
for name in app_password db_admin_password; do
    path=".secrets/$name"
    if [ ! -e "$path" ]; then
        tmp=$(mktemp ".secrets/$name.XXXXXX")
        openssl rand -hex 32 > "$tmp"
        # Compose bind-mounts these files for the unprivileged container users.
        chmod 0444 "$tmp"
        ln "$tmp" "$path" || { rm -f "$tmp"; exit 1; }
        rm "$tmp"
    fi
done
