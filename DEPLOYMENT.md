# Briefloop — Railway production deployment

This guide deploys the existing Docker-based stack to [Railway](https://railway.app): **web** (Next.js), **worker** (queue + Playwright/Firecrawl collection), **scheduler** (cron without a browser), and **firecrawl-local** (optional but recommended primary collector).

SQLite and artifacts stay on a **single shared volume** mounted at `/data` on web, worker, and scheduler. Redeploys and image rebuilds do not wipe that volume when it is attached correctly.

## Architecture

```mermaid
flowchart LR
  subgraph volume["Railway volume /data"]
    DB[(monday-brief.db)]
    Art[artifacts/]
  end
  Web[web: Next.js]
  Worker[worker]
  Sched[scheduler]
  FC[firecrawl-local]
  Web --> volume
  Worker --> volume
  Sched --> volume
  Worker -->|FIRECRAWL_API_URL| FC
```

| Service | Start command | Browser | Volume |
|--------|----------------|---------|--------|
| **web** | `npm start` (default Dockerfile `CMD`) | No | `/data` |
| **worker** | `npm run worker` | Playwright Chromium in image | `/data` |
| **scheduler** | `npx tsx src/worker/scheduler-entry.ts` | No | `/data` |
| **firecrawl-local** | Image `CMD` (see `docker/firecrawl-local/Dockerfile`) | Chromium in sidecar | Not required |

Duplicate schedulers are safe: only one holder renews `scheduler_leadership` and enqueues runs; others log **standby**.

## Prerequisites

- Railway project with billing enabled (Playwright image + worker memory).
- Secrets generated locally (never commit):
  - `SESSION_SECRET` — at least 32 random characters.
  - `WORKSPACE_PASSWORD_HASH` — bcrypt hash for reviewer/workspace login (rotate away from `mondaybrief`).
  - `FIRECRAWL_LOCAL_TOKEN` — shared secret between worker and firecrawl-local.
  - `OPENAI_API_KEY` — if `PRICING_EXTRACTION_PROVIDER=openai` (default in Compose).

Generate a password hash (example):

```bash
node -e "const b=require('bcryptjs'); console.log(b.hashSync('your-secure-password', 10));"
```

## 1. Create the persistent volume

1. In Railway: **Project → Volumes → Add volume** (e.g. `briefloop-data`).
2. Mount path on **web**, **worker**, and **scheduler**: `/data`.
3. Do **not** mount this volume on firecrawl-local.

Contents after first boot:

| Path | Purpose |
|------|---------|
| `/data/monday-brief.db` | SQLite (WAL) |
| `/data/artifacts/` | Screenshots, PPTX, captures |
| `/data/workspace-password.hash` | Seeded from image only if missing |

Migrations run via `scripts/docker-entrypoint.sh` on every process start.

## 2. Deploy firecrawl-local (recommended)

1. **New service** → same repo → set **Dockerfile path** to `docker/firecrawl-local/Dockerfile`.
2. Optional config file: copy settings from `railway/firecrawl.toml`.
3. Variables:
   - `FIRECRAWL_CLOUD=off`
   - `FIRECRAWL_LOCAL_TOKEN` = (secret, same as worker)
4. Networking: enable **private networking**; note internal host (e.g. `firecrawl.railway.internal`) and port `3002`.
5. Health check: if `/health` requires the bearer token, use a **TCP** check on port `3002` or a custom check with the `Authorization` header (Railway dashboard).

## 3. Deploy web

1. **New service** → repo root → `Dockerfile` (see root `railway.toml`).
2. Attach volume at `/data`.
3. **Public networking** → generate domain (HTTPS).
4. Variables (minimum):

| Variable | Value |
|----------|--------|
| `SESSION_SECRET` | Secret (≥32 chars) |
| `WORKSPACE_PASSWORD_HASH` | Bcrypt hash (preferred over file for Railway) |
| `DATABASE_PATH` | `/data/monday-brief.db` |
| `ARTIFACT_ROOT` | `/data/artifacts` |
| `HOSTNAME` | `0.0.0.0` (default in image) |
| `PORT` | Set by Railway automatically |

5. Health check path: `/api/health` (unauthenticated JSON `{ "ok": true }`).

Railway assigns `PORT`; Next.js reads it automatically. Image binds `0.0.0.0`.

## 4. Deploy worker

1. Duplicate service or new service from same `Dockerfile`.
2. Attach the **same** volume at `/data`.
3. **Start command** override:

```bash
npm run worker
```

4. **No public HTTP** required (private service).
5. Variables — include web vars plus collection:

| Variable | Typical production value |
|----------|---------------------------|
| `BRIEFLOOP_COLLECTION_PROVIDER` | `firecrawl` |
| `FIRECRAWL_API_URL` | `http://<firecrawl-private-host>:3002` |
| `FIRECRAWL_LOCAL_TOKEN` | Same as firecrawl service |
| `PRICING_EXTRACTION_PROVIDER` | `openai` |
| `OPENAI_API_KEY` | Secret |
| `OPENAI_MODEL` | e.g. `gpt-6-luna` |
| `BRIEFLOOP_RUN_TIMEOUT_MS` | `1200000` (default) |

Do not set `BRIEFLOOP_SCHEDULE_DEMO_MINUTES` in production.

6. Replicas: **1** worker recommended (SQLite single-writer). Scale vertically if runs are slow.

## 5. Deploy scheduler

1. Same `Dockerfile`, same volume `/data`.
2. **Start command**:

```bash
npx tsx src/worker/scheduler-entry.ts
```

3. Variables:

| Variable | Notes |
|----------|--------|
| `DATABASE_PATH` | `/data/monday-brief.db` |
| `ARTIFACT_ROOT` | `/data/artifacts` |
| `BRIEFLOOP_SCHEDULE_DEMO_MINUTES` | **Unset** in production |

4. Replicas: **1** (leadership lease prevents double enqueue if misconfigured).

Scheduler uses DB schedule (default Monday 07:00 in workspace timezone) plus monitoring slots; no browser session.

## 6. Reviewer authentication (production)

Uses existing workspace password + JWT cookie (`mb_session`):

1. Set `WORKSPACE_PASSWORD_HASH` on **web** (and worker if it ever checks auth — same env for consistency).
2. Set a strong `SESSION_SECRET` on **web**.
3. Share the **plaintext password** with reviewers out-of-band (not in Git).
4. Login URL: `https://<your-railway-domain>/login`.

CLI and offline proof are unchanged locally:

```bash
npm run run -- --input fixtures/controlled/assignment-sample-cases.json --output result.json
npm run proof
```

## Environment variable checklist

### Required (hosted web + worker)

- [ ] `SESSION_SECRET`
- [ ] `WORKSPACE_PASSWORD_HASH` **or** rely on seeded `/data/workspace-password.hash` (not recommended for production)
- [ ] `DATABASE_PATH=/data/monday-brief.db`
- [ ] `ARTIFACT_ROOT=/data/artifacts`
- [ ] `OPENAI_API_KEY` (when extraction provider is `openai`)
- [ ] `FIRECRAWL_LOCAL_TOKEN` + `FIRECRAWL_API_URL` (when provider is `firecrawl`)

### Recommended

- [ ] `OPENAI_MODEL`, `OPENAI_TIMEOUT_MS`
- [ ] `BRIEFLOOP_COLLECT_PAGE_TIMEOUT_MS`
- [ ] `PRICING_EXTRACTION_PROVIDER=openai` or `dom` (dom = no API key, lower quality)

### Local / CI only (do not set on Railway)

- `BRIEFLOOP_SCHEDULE_DEMO_MINUTES`
- `BRIEFLOOP_SCHEDULER_BOOT_AT` (demo scheduling)
- `BRIEFLOOP_HOST_PORT`

### Optional tuning

See `.env.example` for Playwright settle time, vision crops, collection provider fallback (`playwright` only if firecrawl unavailable).

## Production smoke-test checklist

Run after first deploy (replace `BASE` with public URL):

- [ ] `GET BASE/api/health` → `200`, `"ok": true`
- [ ] `GET BASE/login` → 200
- [ ] Login with production password → briefing history loads
- [ ] Worker logs show `[briefloop:worker] ready`
- [ ] Scheduler logs show `[briefloop:scheduler] ready` (not permanent **standby** unless two schedulers)
- [ ] `docker`-equivalent: trigger **manual briefing** in UI → run completes or **partial** with evidence (not silent failure)
- [ ] Download PPTX → file opens
- [ ] Redeploy web image → `GET /api/health` still OK; previous briefings still listed (volume intact)
- [ ] Firecrawl reachable from worker (check run logs for collection errors)

Local regression before push:

```bash
npm run build
npm test
npm run test:integration
docker compose up --build -d
npm run verify:docker
docker compose exec worker npm run chromium-smoke
```

## Graceful shutdown and recovery

- **Web**: Next.js handles SIGTERM on Railway deploys.
- **Worker**: SIGINT/SIGTERM closes SQLite; in-flight job lease expires (`job_queue.lease_until`) and is re-queued on next worker start (`releaseStaleJobLeases`).
- **Scheduler**: SIGTERM closes DB; another replica or restart acquires leadership after lease TTL (~45s).
- **Restart policy**: `ON_FAILURE` in `railway.toml`; Railway restarts crashed containers.

## Troubleshooting

| Symptom | Likely cause |
|---------|----------------|
| 503 on `/api/health` | DB path wrong or volume not mounted |
| Login works but runs stuck queued | Worker down or different DB path than web |
| Double weekly briefings | Two schedulers with separate DBs (volume not shared) |
| Collection failures | `FIRECRAWL_API_URL` not reachable; try private URL or `BRIEFLOOP_COLLECTION_PROVIDER=playwright` |
| Playwright errors in worker | Ensure worker uses this repo’s `Dockerfile` (Chromium deps installed) |

## Related docs

- Local Compose: [docs/engineering/DEPLOY.md](docs/engineering/DEPLOY.md)
- Change log for this deployment pass: [docs/engineering/RAILWAY_DEPLOYMENT_REPORT.md](docs/engineering/RAILWAY_DEPLOYMENT_REPORT.md)
- Architecture: [docs/engineering/ARCHITECTURE.md](docs/engineering/ARCHITECTURE.md)

**Note:** This document does not claim a live Railway URL until you complete deploy and smoke tests on your project.