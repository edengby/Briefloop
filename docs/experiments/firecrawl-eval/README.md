# Firecrawl evaluation (Briefloop)

Isolated experiment — **does not change** the production collector (`src/collectors/live-collector.ts`).

## Requirements

- Docker Desktop (optional, for full Compose comparison)
- Rust / `cargo install firecrawl-local` (Firecrawl Local)
- Chrome or Chromium (Firecrawl Local JS + screenshots)
- Node 22+ at repo root (`npm install` already done for Briefloop)

## Pin

- Self-host Git tag: `v2.11.162` (see `config.ts`)
- Firecrawl Local: install from crates.io on evaluation day; record version in results

## Phase 1 — Firecrawl Local (preferred for screenshots)

```powershell
$env:FIRECRAWL_CLOUD = "off"
firecrawl-local serve
# API: http://127.0.0.1:3002
```

Verify no cloud:

```powershell
curl -s http://127.0.0.1:3002/health
```

## Phase 1 — Full Docker self-host (optional comparison)

```powershell
cd docs/experiments/firecrawl-eval/vendor
git clone --depth 1 --branch v2.11.162 https://github.com/firecrawl/firecrawl.git
cd firecrawl
copy ..\..\deploy\docker-compose.env.example .env
# edit POSTGRES_PASSWORD
docker compose up --build -d
```

Stop Local `serve` first — both default to port `3002`.

## Phase 2–5 — Run experiment

From **repository root**:

```powershell
$env:ARTIFACT_ROOT = "docs/experiments/firecrawl-eval/artifacts/_tmp-runs"
$env:FIRECRAWL_ENGINE = "local"
npx tsx docs/experiments/firecrawl-eval/scripts/run-collection-experiment.ts
npx tsx docs/experiments/firecrawl-eval/scripts/run-reliability-checks.ts
node docs/experiments/firecrawl-eval/scripts/build-contact-sheets.mjs
npx tsx docs/experiments/firecrawl-eval/scripts/generate-report.ts
```

Outputs:

- `FEASIBILITY_REPORT.md`
- `COMPARISON_MATRIX.csv`
- `artifacts/<run-id>/`
- `results/collection-results.json`

## Policy

- Public URLs only; no CAPTCHA bypass
- `FIRECRAWL_CLOUD=off` for Local
- No Firecrawl API keys, paid proxies, or LLM extraction in this experiment