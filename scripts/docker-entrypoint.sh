#!/bin/sh
set -e
mkdir -p /data/artifacts
if [ ! -f /data/workspace-password.hash ]; then
  cp /app/data/workspace-password.hash /data/workspace-password.hash
fi
npm run db:migrate
exec "$@"