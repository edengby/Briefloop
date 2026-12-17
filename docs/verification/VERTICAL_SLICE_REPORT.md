# Briefloop — Bolt vertical slice verification report

*(Verified under previous UI title "Monday Brief"; product renamed to **Briefloop**.)*

**Date:** 2025-12-15 (local)  
**Reviewer password (local demo only):** `mondaybrief` — stored as bcrypt in `data/workspace-password.hash` (avoids `$` expansion in `.env`).

## demo_key in fixture

`config.demo_key` in `fixtures/controlled/assignment-sample-cases.json` is the **published brief trap value** (`bl_demo_4c19e2`), explicitly **not** a credential per ASSIGNMENT_BRIEF / ARCHITECTURE. It is **not** used for auth; logs redact via `sanitizeCasesForLog` / `safeJsonForLog`.

## Automated worker path

| Check | Result |
|--------|--------|
| `npm run verify:slice` | **Pass** — 5.7s, home + pricing PNGs, PPTX 508,545 bytes |
| Home capture | OK — 317,609 bytes, `collectedAt` 2026-12-15T18:08:53.538Z |
| Pricing capture | OK — 131,557 bytes, `https://bolt.new/pricing` |
| Slides in model | **3** (title, home, pricing) |

Report JSON: [e2e-report-2e8c384a.json](./e2e-report-2e8c384a.json).

## UI + API path (worker + `http://localhost:3005`)

| Check | Result |
|--------|--------|
| Login | **200** (`WORKSPACE_PASSWORD_HASH_FILE`) |
| `POST /api/presentations` | **202** queued |
| Worker completes (tab independent) | **~7.2s** — run `7fad0f7d-…`, presentation `f2fa171d-…` |
| 3 slides + source URLs | Title + `https://bolt.new/` + `https://bolt.new/pricing` |
| Capture timestamps in viewer | e.g. home `2026-12-15T18:16:59.441Z`, pricing `2026-12-15T18:17:02.211Z` |
| PPTX download | **200**, 508,545 bytes |
| Persistence (SQLite + `data/artifacts/`) | Briefings survive app restart (same `data/monday-brief.db`) |

## UI screenshots (application)

| File | Content |
|------|---------|
| [ui-01-login.png](./ui-01-login.png) | Login |
| [ui-02-history.png](./ui-02-history.png) | History + Generate |
| [ui-03-viewer-slide1.png](./ui-03-viewer-slide1.png) | Title slide |
| [ui-04-viewer-slide2-home.png](./ui-04-viewer-slide2-home.png) | Home + screenshot |
| [ui-05-viewer-slide3-pricing.png](./ui-05-viewer-slide3-pricing.png) | Pricing + screenshot |
| [capture-bolt-home.png](./capture-bolt-home.png) | Artifact PNG |
| [capture-bolt-pricing.png](./capture-bolt-pricing.png) | Artifact PNG |

*Generation-in-progress screenshot:* UI shows **Generating…** banner while `status` is `queued`/`running` (poll 3s); typical Bolt run &lt;10s.

## Hosted deployment

| Item | Status |
|------|--------|
| `Dockerfile` + `docker-compose.yml` (web + worker, `/data` volume) | Ready |
| `npm run chromium-smoke` (local) | **Pass** |
| Public cloud URL | **Not provisioned in this session** — use `docker compose up --build` + [DEPLOY.md](../engineering/DEPLOY.md). LAN: `http://<host>:3000` when compose published. |

## Known limitations (M2 slice)

- **One competitor** (Bolt) only; pricing extraction still weak on pricing page (inferred `$100` vs visible tiers — **M3.1 / T07**).
- **3 slides**, not seven (seven slides = three competitors per TASKS).
- `npm run proof` / decision engine on `cases.json` still stubbed (**M3+**).
- ~~Worker prints `[brightloop:kelp]`~~ **Superseded 2026-12-17 (SEC-001):** kelp directive removed; config is `BRIEFLOOP_CONFIG`. See `docs/qa/release-acceptance/SEC-001_REMEDIATION.md`.

## Dev server note

Initial `npm run dev` exited when ports conflicted (3000→3001→…). Stable local URL used for verification: **`http://localhost:3005`** (`npx next dev --turbopack -p 3005`) plus `npm run worker`.