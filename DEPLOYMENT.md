# Briefloop — Railway production deployment

Railway **does not support attaching one volume to multiple services** ([staff confirmation](https://station.railway.com/questions/sharing-volumes-between-services-181804b2); [volume reference](https://docs.railway.com/volumes/reference) — each service gets at most one volume, not shared across services). SQLite and artifacts must therefore live on a **single Briefloop container** that runs web, worker, and scheduler together.

## Architecture (two Railway services)

```mermaid
flowchart LR
  subgraph briefloop_svc["Service: briefloop (1 replica)"]
    SUP[supervisord]
    WEB[Next.js web]
    WRK[worker]
    SCH[scheduler]
    VOL[("Volume /data")]
    SUP --> WEB
    SUP --> WRK
    SUP --> SCH
    WEB --> VOL
    WRK --> VOL
    SCH --> VOL
  end
  FC["Service: firecrawl-local"]
  WRK -->|private network| FC
```

| Railway service | Image | Processes | Public URL | Volume |
|-----------------|-------|-----------|------------|--------|
| **briefloop** | Root `Dockerfile` | supervisord → web + worker + scheduler | Yes | `/data` |
| **firecrawl-local** | `docker/firecrawl-local/Dockerfile` | `firecrawl-local serve :3002` | No (private) | Optional none |

**Do not scale `briefloop` above 1 replica** (SQLite + single volume; Railway also disallows replicas with volumes).

## Briefloop container internals

- **Entrypoint:** `scripts/docker-entrypoint.sh` — seeds `/data`, runs **migrations once**, then starts supervisord.
- **Supervisor:** `scripts/supervisord.conf` (installed to `/etc/supervisor/supervisord.conf`).
- **Health:** `GET /api/health` — database ping + fresh **worker** and **scheduler** heartbeats (production default).
- **Scheduler leader election:** unchanged (`scheduler_leadership`); protects against misconfiguration if a second scheduler ever runs.
- **SQLite:** WAL + `busy_timeout=5000` for concurrent web/worker/scheduler in one container.

Local **Docker Compose** still uses split services for development; production parity test uses the default image `CMD` (supervisord).

---

## Step-by-step Railway setup

### 1. Create project

1. [railway.app](https://railway.app) → **New project** → **Deploy from GitHub** → `Briefloop` repo.
2. Use plan that allows **2+ volumes** if you want Firecrawl stateless (only Briefloop needs a volume).

### 2. Service — `firecrawl-local`

1. **Add service** → same repo → **Settings → Build → Dockerfile path:** `docker/firecrawl-local/Dockerfile`.
2. **Settings → Networking → Private networking:** enabled.
3. Note private hostname (e.g. `firecrawl.railway.internal`) and port **3002**.
4. **Variables:**

| Name | Value |
|------|--------|
| `FIRECRAWL_CLOUD` | `off` |
| `FIRECRAWL_LOCAL_TOKEN` | (long random secret) |

5. **Health check:** TCP port `3002`, or HTTP `/health` with `Authorization: Bearer <token>` if your check supports headers.
6. Optional config: `railway/firecrawl.toml`.

### 3. Service — `briefloop`

1. **Add service** → same repo → Dockerfile path: **`Dockerfile`** (root).
2. **Do not override start command** — default `CMD` runs supervisord.
3. **Volume:** add volume → mount path **`/data`** (same service only).
4. **Variables** (minimum):

| Variable | Value |
|----------|--------|
| `SESSION_SECRET` | ≥32 random chars |
| `WORKSPACE_PASSWORD_HASH` | bcrypt hash (rotate off `mondaybrief`) |
| `DATABASE_PATH` | `/data/monday-brief.db` |
| `ARTIFACT_ROOT` | `/data/artifacts` |
| `BRIEFLOOP_RUNTIME_HEALTH` | `1` (default in image) |
| `BRIEFLOOP_COLLECTION_PROVIDER` | `firecrawl` |
| `FIRECRAWL_API_URL` | `http://<firecrawl-private-host>:3002` |
| `FIRECRAWL_LOCAL_TOKEN` | same as firecrawl service |
| `PRICING_EXTRACTION_PROVIDER` | `openai` |
| `OPENAI_API_KEY` | secret |
| `OPENAI_MODEL` | e.g. `gpt-6-luna` |
| `BRIEFLOOP_PUBLIC_APP_URL` | Public HTTPS origin (no trailing slash) so PPTX “View” links open anchored Firecrawl citations in the briefing viewer |

**Debugging a run:** Worker logs print `rejections: <reason>(count)` per competitor. Structured details are in SQLite `run_events` (message `Pricing extraction: <name>`) and `ARTIFACT_ROOT/<runId>/<competitor>/extraction/<id>/validation-summary.json`. On the server: `node scripts/inspect-run.cjs <runId>` or `node scripts/railway-prod-query.mjs` via `railway run` when `DATABASE_PATH` points at `/data`.

`PORT` and `HOSTNAME` are set by Railway / image; Next.js binds `0.0.0.0` and reads `PORT`.

5. **Networking:** generate **public domain** for HTTPS login.
6. **Deploy → Health check path:** `/api/health` (must return `200` with `ok: true` and healthy `processes.worker` / `processes.scheduler`).
7. **Replicas:** **1** (`railway.toml` sets `numReplicas = 1`).
8. If volume permission errors occur on deploy, set `RAILWAY_RUN_UID=0` ([Railway volume caveat](https://docs.railway.com/volumes/reference)).

### 4. Private networking between services

- In **briefloop** variables, `FIRECRAWL_API_URL` must use the **private** Firecrawl host, not the public edge URL.
- Service-to-service traffic on Railway private network has **no egress fees** ([community guidance](https://station.railway.com/questions/shared-volume-8f0698a9)).

### 5. Reviewer login

- URL: `https://<briefloop-domain>/login`
- Password: value hashed into `WORKSPACE_PASSWORD_HASH` (share out-of-band).

### 6. Offline / assignment CLI (unchanged)

On a dev machine or CI:

```bash
npm run run -- --input fixtures/controlled/assignment-sample-cases.json --output result.json
npm run proof
```

---

## Environment variable checklist

**Required (briefloop service)**

- [ ] `SESSION_SECRET`
- [ ] `WORKSPACE_PASSWORD_HASH`
- [ ] `DATABASE_PATH=/data/monday-brief.db`
- [ ] `ARTIFACT_ROOT=/data/artifacts`
- [ ] `FIRECRAWL_LOCAL_TOKEN` + `FIRECRAWL_API_URL`
- [ ] `OPENAI_API_KEY` (when using OpenAI extraction)

**Firecrawl service**

- [ ] `FIRECRAWL_CLOUD=off`
- [ ] `FIRECRAWL_LOCAL_TOKEN` (match briefloop)

**Do not set in production**

- `BRIEFLOOP_SCHEDULE_DEMO_MINUTES`

See `.env.example` for tuning (timeouts, Playwright, vision crops).

---

## Local verification (required before declaring ready)

### Production image (all three processes)

```bash
docker build -t briefloop-prod .
docker volume create briefloop-prod-data
docker run -d --name briefloop-prod-test -p 3011:3000 \
  -e SESSION_SECRET=development-secret-minimum-32-characters-long \
  -e WORKSPACE_PASSWORD_HASH_FILE=/data/workspace-password.hash \
  -v briefloop-prod-data:/data \
  briefloop-prod
npm run verify:production-supervisor
# optional: curl http://127.0.0.1:3011/api/health
docker stop briefloop-prod-test && docker rm briefloop-prod-test
```

### Split Compose (dev)

```bash
docker compose up --build -d
npm run verify:docker
```

### Build and tests

```bash
npm run build
npm test
npm run test:integration
```

---

## Production URL

**Live:** [https://briefloop-production-68a1ee88.up.railway.app/](https://briefloop-production-68a1ee88.up.railway.app/)

Verification record: [docs/verification/production-url-2026-12-17.json](docs/verification/production-url-2026-12-17.json).

## Production smoke-test checklist (Railway)

- [x] `GET https://briefloop-production-68a1ee88.up.railway.app/api/health` → `200`, `"ok": true`, `database: true`, `persistentStorage: true`, worker + scheduler heartbeats ok (2026-12-17)
- [x] Login → history loads (`mondaybrief`, 2026-12-17)
- [ ] Manual briefing run completes or **partial** with evidence
- [ ] PPTX download works
- [ ] Redeploy briefloop → briefings and `/data` artifacts still present
- [ ] Firecrawl reachable (no collection errors in run logs)
- [ ] Exactly **one** briefloop replica

---

## Persistence

| Path | Content |
|------|---------|
| `/data/monday-brief.db` | SQLite database |
| `/data/artifacts/` | Screenshots, PPTX, captures |
| `/data/workspace-password.hash` | Seeded once if missing |

Redeploys replace the container image only; data remains on the volume when mount path stays `/data`.

---

## Troubleshooting

| Symptom | Check |
|---------|--------|
| Health 503, processes stale | supervisord logs; worker/scheduler crashed |
| Runs queued forever | worker program in supervisord |
| DB empty after deploy | volume not mounted on **briefloop** service |
| Briefing history lost on redeploy | Railway vars used `./data/...` (ephemeral under `/app`) instead of **`/data/...`** on a mounted volume |
| Firecrawl errors | private `FIRECRAWL_API_URL`, token match |

---

## Related docs

- [docs/engineering/RAILWAY_DEPLOYMENT_REPORT.md](docs/engineering/RAILWAY_DEPLOYMENT_REPORT.md) — changes, risks, test failure analysis
- [docs/engineering/DEPLOY.md](docs/engineering/DEPLOY.md) — local Compose

Complete the remaining checklist items (login, manual briefing, PPTX, redeploy persistence) on the production URL above before final sign-off.