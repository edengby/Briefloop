# Firecrawl Local + OpenAI pricing pipeline — implementation report

**Branch:** `feature/firecrawl-openai-pipeline`  
**Commits:** `6462197` (pipeline), `75c70b3` (Firecrawl Docker pin/build)  
**Status:** Code + Docker image verified (`GET /health` → `firecrawl-local` **0.1.1**). Full live seven-slide + OpenAI extraction pending owner `OPENAI_API_KEY`.  
**Public deploy:** **NO-GO** (licensing review + evidence review per assignment)

## Architectural changes

| Layer | Before | After |
|-------|--------|-------|
| Collection | Playwright only | `BRIEFLOOP_COLLECTION_PROVIDER` → Firecrawl Local (`http://firecrawl:3002`) or Playwright fallback |
| Extraction | DOM `dom-pricing.ts` (offline CI only) | `PRICING_EXTRACTION_PROVIDER=openai` — prices/intervals come from structured model output only; DOM not used as production fallback |
| Pricing screenshots | Fixed top crop | Semantic region: Playwright locator or DOM-fraction crop via **sharp** on full-page artifact |
| Validation | Plan anchors + normalize | + `validateExtractionCandidates` (evidence blocks, blocked-page rejection) |

Pipeline: **Firecrawl → capture artifacts → OpenAI candidates → deterministic validation → compare → deck**.

## Environment

See [.env.example](../../.env.example). Required for live AI extraction:

- `OPENAI_API_KEY` (never commit)
- `OPENAI_MODEL` (default `gpt-6-luna` — verify against account)
- `PRICING_EXTRACTION_PROVIDER=openai`
- `BRIEFLOOP_COLLECTION_PROVIDER=firecrawl`
- `FIRECRAWL_API_URL=http://firecrawl:3002`

Compose builds `briefloop-firecrawl-local:0.1.1` from `docker/firecrawl-local/Dockerfile` (`firecrawl-local` crate **0.1.1**, v2 scrape API) with `FIRECRAWL_CLOUD=off` and Chromium.

Offline/tests: `PRICING_EXTRACTION_PROVIDER=dom` (set in `vitest.config.ts`).

## Tests

| Suite | Purpose |
|-------|---------|
| `npm test` | 166 tests (44 files) incl. `pricing-extraction-golden.test.ts`, `p0-pptx-data-integrity.test.ts` |
| `npm run build` | Next.js production build (excludes `docs/experiments` vendor from `tsc`) |
| `npm run test:integration` | Worker + extraction mocks |
| `npm run test:e2e` | UI workflows unchanged |

Golden fixtures: `fixtures/regression/*` (Lovable Teams, Replit Free/Core, Bolt per-seat, Cloudflare challenge).

## Live E2E (operator checklist)

1. `docker compose up --build -d` (allow time for Firecrawl Rust image on first build)
2. Set `OPENAI_API_KEY` in Compose env / `.env`
3. `npm run verify:seven-slide` with `BRIEFLOOP_BASE_URL`
4. Inspect `artifacts/<run>/extraction/<competitor>/openai-*.json`
5. Review targeted `*-display.png` vs `*-full.png`

## Known limitations

- Firecrawl Docker image installs `firecrawl-local` **0.1.1** via `cargo +nightly` (~5 min first build). `cargo install` on stable fails on transitive `edition2024` deps.
- DOM-fraction crop is a fallback when Playwright element screenshot is unavailable; limitation text recorded in run when region unknown.
- Stale capture fallback should be re-validated for blocked content (follow-up).
- Token cost estimation not wired to billing API yet (usage logged in `run_events`).

## Recommendation

**CONDITIONAL GO** for merged feature branch after:

1. Owner validates `OPENAI_MODEL` + API key on staging stack  
2. One full live seven-slide deck + LibreOffice readability pass on pricing crops  
3. Firecrawl licensing sign-off  

**NO-GO** for public deployment until above complete.