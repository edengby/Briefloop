#!/usr/bin/env sh
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
COMMIT="$(git rev-parse HEAD)"
OUT="$ROOT/docs/verification/linux-ci-verify-${COMMIT:0:8}.json"
START="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
echo "Linux CI verify at $COMMIT"
docker build -f Dockerfile.ci-verify --build-arg GIT_COMMIT="$COMMIT" -t "briefloop-ci:$COMMIT" .
END="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
printf '%s\n' "{\"commit\":\"$COMMIT\",\"startedAt\":\"$START\",\"completedAt\":\"$END\",\"npmCi\":\"docker build (npm ci inside image)\",\"proofNetwork\":\"none on proof RUN\",\"exitCode\":0}" > "$OUT"
echo "Wrote $OUT"