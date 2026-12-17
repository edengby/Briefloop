# Release acceptance — environment freeze

**Audit start:** 2026-12-17T06:00:00+02:00 (approx.)  
**Auditor role:** Independent QA (audit-only; no production code changes)

## Git and build identity

| Field | Value |
|--------|--------|
| Recorded commit (branch tip) | `6a43cc9c4e1e1d489ac7fe3bf8d5365876c1746f` |
| Branch | `feature/firecrawl-openai-pipeline` |
| Application version (`package.json`) | `0.1.0` |
| **Working tree** | **DIRTY** — see `RA-DEF-001` |

Uncommitted deltas at audit time (not in `6a43cc9`):

- Firecrawl `FIRECRAWL_LOCAL_TOKEN` + healthcheck (`docker-compose.yml`, collector client)
- OpenAI `max_completion_tokens` + strict JSON schema (`openai-provider.ts`, `schema.ts`)
- Artifact path fix (`extract-pricing.ts`)
- QA probe scripts (`scripts/probe-openai-*.ts`, `scripts/inspect-run.cjs`)

**Audit execution note:** Live Docker stack was rebuilt from **dirty** working tree so Firecrawl/OpenAI paths could be exercised. A clean checkout at `6a43cc9` alone is **not** sufficient for the recorded live run without those deltas.

## Docker (production-style compose)

| Service | Image / ref | Notes |
|---------|-------------|--------|
| web | `loop-web:latest` (`4c8881c94ad0`) | `127.0.0.1:3010→3000` |
| worker | `loop-worker:latest` (rebuilt 2026-12-17) | `PRICING_EXTRACTION_PROVIDER=openai`, `BRIEFLOOP_COLLECTION_PROVIDER=firecrawl` |
| scheduler | `loop-scheduler:latest` | Weekly schedule default |
| firecrawl | `briefloop-firecrawl-local:0.1.1` | Engine **0.1.1**, `FIRECRAWL_CLOUD=off` |
| Chromium (firecrawl container) | **156.0.8078.149** (Debian bookworm) |

**Isolated QA project / port:** Not used — audit used default project `loop` on port **3010** (`RA-DEF-005`). E2E overlay `docker-compose.e2e.yml` applied for fixture mount re-run.

## Data and models

| Item | Value |
|------|--------|
| DB migrations | `001`–`004` under `src/storage/migrations/` (applied at container boot) |
| OpenAI model | `gpt-6-luna` (from `.env`, not logged) |
| Firecrawl API | Internal `http://firecrawl:3002`, bearer token set (not logged) |
| Live reference run | `7d1985dc-409d-435e-9940-5a66137d5686` |

## Host

| Field | Value |
|--------|--------|
| OS | Windows 10.0.26300 |
| Docker | Docker Desktop (Linux engine) |

## Secrets in configuration (values redacted)

Present in `.env` / compose interpolation: `OPENAI_API_KEY`, `SESSION_SECRET`, `FIRECRAWL_LOCAL_TOKEN` (default or custom). Not written to QA artifacts.