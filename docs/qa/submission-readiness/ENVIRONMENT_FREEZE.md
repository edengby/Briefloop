# Environment freeze (release candidate)

| Field | Value |
|-------|--------|
| **Release commit (code RC)** | `391dc548655cbd7fb1401aae281c0a7785b3ff78` |
| **Evidence package commit** | `eced979fc0d0edf1c7d76a7799fa20696fb9728b` |
| **Branch** | `feature/firecrawl-openai-pipeline` |
| **Frozen at (UTC)** | 2026-12-17 |
| **Node** | 22.x (host dev) |
| **Isolation project** | `COMPOSE_PROJECT_NAME=briefloop-src-qa` |
| **Host port** | `BRIEFLOOP_HOST_PORT=3020` |
| **Volumes** | Fresh (`docker compose down -v` before bring-up) |

## Verification on frozen commit

| Gate | Result | Evidence |
|------|--------|----------|
| `npm test` | **PASS** | 172 tests, 2026-12-17 |
| `npm run build` | **PASS** | 2026-12-17 |
| `npm run verify:seven-slide` (port 3020) | **PASS** | run `74b99ab2-123d-400a-9d38-661ed03e6684`, PPTX 625350 B |
| Playwright E2E (base 3020, fixtures) | **PASS** | 41 passed, 1 skipped `@network` |
| Post-remediation live run (prior stack port 3010) | **PASS** (partial live) | `befc3450-6f68-4715-bdc9-eb9c7f493c6d` |

## Operational dependencies

- Docker Compose: web, worker, scheduler, Firecrawl Local (`docker/firecrawl-local`)
- `OPENAI_API_KEY` + `OPENAI_PRICING_MODEL` for live pricing extraction
- `FIRECRAWL_LOCAL_TOKEN` when Firecrawl binds `0.0.0.0`
- Firecrawl upstream licensing: **pending review** (see `DECISIONS.md`)

## Reproduce isolated stack

```powershell
$env:COMPOSE_PROJECT_NAME = "briefloop-src-qa"
$env:BRIEFLOOP_HOST_PORT = "3020"
docker compose down -v
docker compose up -d --build
$env:BRIEFLOOP_HOST_PORT = "3020"
npm run verify:seven-slide
```