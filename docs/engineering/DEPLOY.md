# Deployment

## Local Docker Compose (primary dev + integration)

```bash
docker compose up --build -d
```

- **App URL:** http://127.0.0.1:3010 (override host port with `BRIEFLOOP_HOST_PORT`; maps container 3000)
- **Demo login password:** `mondaybrief` (from `data/workspace-password.hash.example` seeded on first volume init)
- **Override secrets:** set `SESSION_SECRET` in shell or `.env` (not committed)

Checks:

```bash
npm run verify:docker
docker compose exec worker npm run chromium-smoke
docker compose ps
```

Persistence lives on volume `briefloop-data` (`/data` in containers). Restart test: `docker compose restart` then re-run `verify:docker`.

## Railway (production)

See **[DEPLOYMENT.md](../../DEPLOYMENT.md)** at the repo root for multi-service Railway setup, volume mounts, env checklist, and smoke tests. Implementation notes: [RAILWAY_DEPLOYMENT_REPORT.md](RAILWAY_DEPLOYMENT_REPORT.md).

Public login URL: **pending** until you complete deploy and verification on your Railway project.