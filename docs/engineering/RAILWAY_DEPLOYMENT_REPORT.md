# Railway deployment report (revised)

**Date:** 2026-12-17 (revision 2)  
**Scope:** Two-service Railway layout — single supervised Briefloop container + Firecrawl Local.

## Railway volume limitation (verified)

| Source | Finding |
|--------|---------|
| [Sharing volumes between services](https://station.railway.com/questions/sharing-volumes-between-services-181804b2) | Railway staff: **not possible**; use MinIO/S3 for cross-service data |
| [Volumes reference](https://docs.railway.com/volumes/reference) | Each service: **one volume**; **replicas cannot be used with volumes** |
| [Shared volumes feedback](https://station.railway.com/feedback/shared-volumes-a4053215) | No ETA for multi-attach volumes |

**Conclusion:** The prior three-service Briefloop layout (web / worker / scheduler each with `/data`) is **not viable** on Railway. All SQLite + artifact I/O must run in **one** service with one mounted volume.

## Architecture change

| Before (invalid on Railway) | After |
|----------------------------|--------|
| 3 Briefloop services + Firecrawl | **1** Briefloop service (supervisord: web + worker + scheduler) + **1** Firecrawl |
| Volume on 3 services | Volume only on Briefloop service at `/data` |

## Implementation summary

- **supervisord** in production image (`supervisor` Debian package, `scripts/supervisord.conf`)
- **Entrypoint:** migrate once → `supervisord -n`
- **Heartbeats:** `process_heartbeats` table; `/api/health` checks DB + worker + scheduler freshness
- **SQLite:** `busy_timeout=5000` (WAL unchanged)
- **Scheduler leadership:** retained (migration 008)
- **Compose:** split services kept for dev; default `CMD` is supervised stack for Railway parity

## Local verification status (2026-12-17)

| Gate | Result |
|------|--------|
| `npm run build` | **PASS** |
| `npm test` | **PASS** (253 tests) |
| `npm run test:integration` | **PASS** (20 tests) |
| `docker build -t briefloop-prod .` | **PASS** |
| `npm run verify:production-supervisor` (port 3011, supervisord image) | **PASS** — `/api/health` returned `ok: true` with worker + scheduler heartbeats |

**Not verified here:** Railway-hosted URL, Firecrawl private networking on Railway, volume persistence across Railway redeploy.

## Test failure analysis (six failures observed earlier)

| Test | Root cause | Production / reviewer impact |
|------|------------|--------------------------------|
| **scenario-pipeline-shared** | **Working tree drift:** local `scenario-a-result.json` regenerated with `sc-a-ctrl-1` while test inline input uses `sc-a-1`. Clean `main` artifact matches. | **None** on clean clone; restore file or avoid committing stale scenario artifacts |
| **pricing-extraction-golden (replit)** | `RENDERED_TEXT_RE` required `\n` only; fixture `replit-free-vs-paid.html` uses **CRLF**, so envelope did not parse → zero DOM rows | **DOM / offline path** when captures contain CRLF envelopes; fixed with `\r?\n` in regex |
| **pricing-crop-semantic (×4)** | Lovable/Bolt rendered-text band used `minSpan` 0.18 without hard cap before FAQ; slice included “Frequently asked questions” → `faq_in_band` | **PPTX pricing crops** on long pages with FAQ; fixed by capping `yEnd` before FAQ index |
| *(none remaining after fixes)* | Re-run full suite after fixes | — |

**Reviewer acceptance:** CLI `npm run run` and `npm run proof` do not depend on crop-semantics tests; replit golden guards DOM extraction used in fallback/`PRICING_EXTRACTION_PROVIDER=dom` paths.

## Risks

| Risk | Mitigation |
|------|------------|
| Single container = single point of failure | supervisord `autorestart`; Railway restart policy |
| Brief deploy blip when volume attached | Railway documents brief downtime on volume redeploy |
| Memory (Playwright + Next + Firecrawl client) | Size Railway plan appropriately |
| Mis-scaling replicas | `numReplicas = 1`; do not enable scaling |
| Default password | `WORKSPACE_PASSWORD_HASH` in Railway secrets |

## Remaining blockers

- **Hosted Railway deploy** not executed from this repo session — complete `DEPLOYMENT.md` smoke checklist on your project
- **Private `FIRECRAWL_API_URL`** is environment-specific

## Files touched (revision 2)

- `Dockerfile`, `scripts/docker-entrypoint.sh`, `scripts/supervisord.conf`, `scripts/verify-production-supervisor.ts`
- `src/runtime/*`, `src/storage/db.ts`, migrations `009_process_heartbeats.sql`
- `app/api/health/route.ts`, worker/scheduler heartbeat writes
- `DEPLOYMENT.md`, `railway.toml`, `docker-compose.yml`, `package.json`
- Test fixes: `dom-pricing.ts`, `pricing-crop-layout.ts`, `capture-content.ts`
- Tests: `runtime-health.test.ts`, updated `health-route.test.ts`