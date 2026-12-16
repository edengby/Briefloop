# Briefloop — Firecrawl self-hosted collection feasibility

**Run ID:** `2026-12-16T19-43-33-438Z`  
**Recorded:** 2026-12-16T19:45:38.308Z  
**Firecrawl pin:** `v2.11.162`  
**Production pipeline:** unchanged (experiment isolated under `docs/experiments/firecrawl-eval/`)

## Executive recommendation

**CONDITIONAL GO (Firecrawl Local)** — measured `competitor_content` rate is higher than Playwright in this experiment, with cloud disabled and screenshots present. Proceed only after legal review of AGPL-3.0, Replit pricing-parser validation on Firecrawl markdown, and an adapter layer that preserves Briefloop verification gates. **NO-GO for full Docker Compose** as default collector until Fire-engine screenshots are deployed.

## Phase 1 — Deployment options

| Option | Complexity | Cloud fallback | Screenshots (default) | Notes |
| --- | --- | --- | --- | --- |
| Firecrawl Local (`firecrawl-local serve`, `FIRECRAWL_CLOUD=off`) | Low — single binary, no queue/DB | Disabled via env | Requires local Chrome/Chromium | Same v2 scrape API on :3002 |
| Full self-hosted Docker Compose (`v2.11.162`) | High — API, workers, Redis, RabbitMQ, Postgres, Playwright service | Not used when self-hosted (no cloud API key configured) | **Not in default stack** per [Firecrawl self-host docs](https://docs.firecrawl.dev/contributing/self-host) — needs Fire-engine | Operational ownership of full stack |

**Simplest path that satisfies Briefloop artifacts (HTML, Markdown, screenshots):** Firecrawl Local with `FIRECRAWL_CLOUD=off` and a local Chrome install, unless Fire-engine is added to Docker.

## Phase 2 — Live collection (3 rounds × 6 pages)

Engines compared: **Briefloop Playwright** (`src/collectors/live-collector.ts`) vs **Firecrawl** (`local`).

| Metric | Playwright median ms | Firecrawl median ms |
| --- | ---: | ---: |
| Per-page elapsed (median ms) | 2727 | 4218.5 |
| Process RSS peak (median MB, harness only) | 162 | 161.5 |
| Screenshots present (all rows) | yes | yes |
| `competitor_content` rows | 3 / 18 | 15 / 18 |
| Challenge / denied rows | 15 | 3 |

**Interpretation:** Playwright hit repeated Replit/Bolt blocks in this window while Firecrawl Local (Chrome, distinct UA) retrieved marketing HTML. Anti-bot outcomes are time- and IP-dependent; do not treat one run as guarantees.

**Replit pricing note:** Firecrawl markdown includes annual-billing toggle text; the shared DOM parser may emit a spurious `Free:$20` row alongside Core/Pro — treat as parser validation debt, not verified pricing, until golden tests pass on Firecrawl-shaped HTML.

Artifacts:

- Raw HTML: `artifacts/2026-12-16T19-43-33-438Z/round-*/`
- Markdown: `artifacts/2026-12-16T19-43-33-438Z/round-*/**/*.md`
- Screenshots: `artifacts/2026-12-16T19-43-33-438Z/round-*/**/*.png`
- Contact sheets: `artifacts/contact-sheets/`
- Matrix: [COMPARISON_MATRIX.csv](./COMPARISON_MATRIX.csv)

### Content classification (challenge / denied)

Rows use Briefloop `classifyCapturedPageContent` on rendered text — unavailable pages must **not** be treated as verified competitor content.

## Phase 3 — Pricing extraction (deterministic)

Parser: `src/collectors/extract/dom-pricing.ts` (no LLM). HTML wrapped with Briefloop rendered-text comment from Firecrawl markdown/rawHtml.

- playwright r1 lovable: Free $0 USD unknown (unknown); Pro $25 USD monthly (flat_monthly); Business $50 USD monthly (flat_monthly)
- firecrawl-local r1 lovable: Free $0 USD unknown (unknown); Pro $25 USD monthly (flat_monthly); Business $50 USD monthly (flat_monthly)
- playwright r1 replit: (no rows)
- firecrawl-local r1 replit: Core $20 USD annual (annual); Free $20 USD annual (annual); Pro $100 USD annual (annual)
- playwright r1 bolt: Free $0 USD monthly (flat_monthly); Pro $25 USD monthly (flat_monthly); Teams $30 USD monthly (per_seat)
- firecrawl-local r1 bolt: Free $0 USD monthly (flat_monthly); Pro $25 USD monthly (flat_monthly)
- playwright r2 lovable: Free $0 USD unknown (unknown); Pro $25 USD monthly (flat_monthly); Business $50 USD monthly (flat_monthly)
- firecrawl-local r2 lovable: Free $0 USD unknown (unknown); Pro $25 USD monthly (flat_monthly); Business $50 USD monthly (flat_monthly)
- playwright r2 replit: (no rows)
- firecrawl-local r2 replit: Core $20 USD annual (annual); Free $20 USD annual (annual); Pro $100 USD annual (annual)
- playwright r2 bolt: Free $0 USD monthly (flat_monthly); Pro $25 USD monthly (flat_monthly); Teams $30 USD monthly (flat_monthly)
- firecrawl-local r2 bolt: Free $0 USD monthly (flat_monthly); Pro $25 USD monthly (flat_monthly)
- playwright r3 lovable: Free $0 USD unknown (unknown); Pro $25 USD monthly (flat_monthly); Business $50 USD monthly (flat_monthly)
- firecrawl-local r3 lovable: Free $0 USD unknown (unknown); Pro $25 USD monthly (flat_monthly); Business $50 USD monthly (flat_monthly)
- playwright r3 replit: (no rows)
- firecrawl-local r3 replit: Core $20 USD annual (annual); Free $20 USD annual (annual); Pro $100 USD annual (annual)
- playwright r3 bolt: Free $0 USD monthly (flat_monthly); Pro $25 USD monthly (flat_monthly); Teams $30 USD monthly (flat_monthly)
- firecrawl-local r3 bolt: Free $0 USD monthly (flat_monthly); Pro $25 USD monthly (flat_monthly)

## Phase 4 — Reliability

| Check | Result | Detail |
| --- | --- | --- |
| api_health | PASS | readiness/health OK |
| no_cloud_fallback | PASS | example.com scrape OK, no cloud marker |
| failure_does_not_throw | PASS | collection harness returns structured failure rows (verified in run-collection-experiment.ts) |
| challenge_html_not_verified_pricing | PASS | challenge-like rendered text yields zero pricing rows |
| offline_replay_parser | PASS | fixture lovable rows=2 |
| verified_gate | PASS | security_challenge is not verified competitor content |
| restart_recovery | PASS | API healthy after manual process restart (see experiment log) |

## Phase 5 — Licensing

Firecrawl is AGPL-3.0 (verify `LICENSE` in pinned release). Self-hosting obligates compliance review for network deployment and modifications.

## Measured recommendation gate

Do **not** migrate `live-collector.ts` until this report and artifacts are reviewed. Favor **keeping Playwright** if Firecrawl cannot match screenshot + verification rates on Replit/Bolt anti-bot pages without cloud fallback.

---

*Generated by `scripts/generate-report.ts`.*
