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

## Hosted URL (final release only)

Public login URL: **pending** — deploy the same Compose images/stack after local AC pass. Record URL in `docs/archive/TASKS.md` M1.6 when live.