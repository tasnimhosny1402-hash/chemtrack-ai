#!/bin/sh
# Archive only tracked release inputs. Keep local demo screens and fixtures off the server.
set -eu
cd "$(git rev-parse --show-toplevel)"
set -- .dockerignore stack.yaml compose.hermes.yaml infra/postgres backend/Dockerfile \
  backend/requirements.txt backend/app frontend/package.json frontend/package-lock.json \
  frontend/angular.json frontend/tsconfig.json frontend/tsconfig.hermes.json \
  frontend/public frontend/src/index.html frontend/src/styles.css frontend/src/main.hermes.ts \
  frontend/src/bootstrap.ts frontend/src/check-hermes.mjs frontend/src/ui frontend/src/app/shared
for feature in customs-review environmental-assessments final-delivery fleet-monitoring home \
  inventory receiving safety-agent shipment-registration team traffic transport trip-incidents \
  verification workspace workspace-reports
do
  set -- "$@" "frontend/src/app/features/$feature"
done
exec git archive --format=tar HEAD -- "$@"
