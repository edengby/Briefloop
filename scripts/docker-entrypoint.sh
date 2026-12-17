#!/bin/sh
set -e
mkdir -p /data/artifacts
if [ ! -f /data/workspace-password.hash ]; then
  cp /app/data/workspace-password.hash /data/workspace-password.hash
fi
# Once per container start (supervised Railway deploy or single-process Compose service).
npm run db:migrate
if [ "$1" = "supervisord" ]; then
  shift
  exec /usr/bin/supervisord "$@"
fi
exec "$@"