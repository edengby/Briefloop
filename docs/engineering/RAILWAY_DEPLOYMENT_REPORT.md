# Railway deployment preparation — change report

**Date:** 2026-12-17  
**Scope:** Production readiness for Railway using existing Docker/SQLite architecture. No decision-engine or PostgreSQL migration.

## Summary

Briefloop is packaged for a **four-service Railway layout** (web, worker, scheduler, firecrawl-local) sharing one volume at `/data`. Code changes are limited to health checks, scheduler leader election, graceful shutdown, and Docker/Railway wiring.

## Changes made

| Area | Change |
|------|--------|
| **Health** | `GET /api/health` (DB ping); middleware allows unauthenticated access; Compose healthcheck updated |
| **Scheduler** | Migration `008_scheduler_leadership.sql` + `renewSchedulerLeadership()` to prevent duplicate enqueue across replicas |
| **Shutdown** | Worker and scheduler handle `SIGTERM` (Railway deploy signal) |
| **Docker** | `ENTRYPOINT` → `docker-entrypoint.sh` in `Dockerfile` (migrations + volume seed); `next start -H 0.0.0.0` for Railway `PORT` |
| **Railway** | Root `railway.toml` (web), `railway/firecrawl.toml` |
| **Docs** | Root `DEPLOYMENT.md` (steps, env checklist, smoke tests) |
| **Tests** | `tests/health-route.test.ts`, `tests/scheduler-leadership.test.ts` |

## Risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| SQLite on shared network volume (multi-process) | Medium | WAL mode already enabled; keep **one worker**; avoid multiple writers |
| Railway volume mis-mounted on one service | High | Smoke test: enqueue run from web, confirm worker sees same DB |
| Firecrawl health check needs bearer token | Low | Use TCP check or custom header in Railway |
| Competitor anti-bot (Replit/Bolt) | Known product limit | Partial runs; documented in DECISIONS.md |
| Default `mondaybrief` if hash not overridden | High | Require `WORKSPACE_PASSWORD_HASH` in production checklist |
| Firecrawl Local licensing for public deploy | Medium | DECISIONS.md notes licensing review pending |

## Remaining blockers (not verified in this pass)

- **No live Railway deploy** was executed from this environment; public URL, worker, scheduler, and volume persistence are **unverified** until you run `DEPLOYMENT.md` smoke tests.
- **firecrawl-local** private DNS hostname is project-specific.
- **Cost/memory** for Playwright + Firecrawl on Railway plans not benchmarked.

## Offline / CI impact

- `npm run proof`, reviewer CLI, and `Dockerfile.ci-verify` unchanged (no Railway env required).
- `docker compose` still works; redundant `entrypoint:` keys removed from compose (now in Dockerfile).

## Files touched (implementation)

- `app/api/health/route.ts`
- `middleware.ts`
- `Dockerfile`, `docker-compose.yml`, `package.json`, `railway.toml`, `railway/firecrawl.toml`
- `src/storage/migrate.ts`, `src/storage/migrations/008_scheduler_leadership.sql`
- `src/worker/scheduler.ts`, `scheduler-entry.ts`, `scheduler-leadership.ts`, `index.ts`
- `tests/health-route.test.ts`, `tests/scheduler-leadership.test.ts`
- `DEPLOYMENT.md`, this report

## Recommended next steps

1. Create Railway project + shared volume + four services per `DEPLOYMENT.md`.
2. Set secrets and production password hash.
3. Run smoke-test checklist; record URL in release notes when green.
4. Optional: add GitHub Action that runs `npm run build && npm test` only (no deploy).