#!/bin/sh
# Local pilot only. Package the public CA in the debug client and keep the service key on the host.
set -eu
cd "$(dirname "$0")/.."
umask 077
dest=.secrets/mobile-tls
mkdir -p .secrets
if [ -d "$dest" ]; then
    openssl x509 -checkend 0 -noout -in "$dest/server.pem"
    exit 0
fi
stage=$(mktemp -d .secrets/mobile-tls.XXXXXX)
trap 'rm -r "$stage"' EXIT
mkdir -p "$stage/android-res/raw"
openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj '/CN=ChemTrack local pilot CA' \
    -addext 'basicConstraints=critical,CA:TRUE' -addext 'keyUsage=critical,keyCertSign' \
    -keyout "$stage/ca.key" -out "$stage/android-res/raw/local_ca.pem" 2>/dev/null
openssl req -new -newkey rsa:2048 -nodes -subj '/CN=localhost' \
    -keyout "$stage/server.key" -out "$stage/server.csr" 2>/dev/null
cat > "$stage/extensions" <<'EXT'
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:localhost,IP:127.0.0.1
EXT
openssl x509 -req -days 180 -in "$stage/server.csr" -CA "$stage/android-res/raw/local_ca.pem" \
    -CAkey "$stage/ca.key" -CAserial "$stage/ca.srl" -CAcreateserial -extfile "$stage/extensions" -out "$stage/server.pem"
mkdir "$dest"
mv "$stage/android-res" "$stage/server.key" "$stage/server.pem" "$dest/"
