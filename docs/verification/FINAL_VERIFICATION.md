# Briefloop — Final verification & release gate

**Document date:** 16 December **2026** (local, Asia/Jerusalem).  
**Release-freeze RC:** `59733518410183f3170d5c36a4fec997b6f4add0` — see `docs/qa/final-audit/FINAL_UI_QA_REPORT.md` (`docker-compose.e2e.yml`, capture fixtures, **42** E2E specs, 181-ID matrix closure).  
**Prior verified revision:** `3a68c03376df9fe8faee3beb2a71d49bcfcae12a` — code freeze after focused re-audit (`683fde8`).

**Local acceptance** = commands below on this machine / Linux Docker verify image. **Hosted acceptance:** production URL verified 2026-12-17 — [production-url-2026-12-17.json](./production-url-2026-12-17.json) (`https://briefloop-production-68a1ee88.up.railway.app/`). Submission demo video still operator-owned.

---

## 1. Regression commands

| Command | Status | Result |
|---------|--------|--------|
| `npm ci` (Linux Docker) | **PASS** | `Dockerfile.ci-verify` stage `RUN npm ci` (Debian bookworm, Node 22). |
| `npm ci` (Windows host) | **LIMITATION** | `EPERM` on `node_modules` teardown; lockfile present; use Docker verify for reproducibility. |
| `npm run build` | **PASS** | Next.js production build. |
| `npm test` | **PASS** | **147** tests, **38** files (vitest). Exit **0**. |
| `npm run test:integration` | **PASS** | `tests/integration/**` (incl. real Chromium egress, partial run status, evidence provenance). |
| `npm run test:coverage` | **PASS** | **95.32%** lines / **81.74%** branches (thresholds in `vitest.config.ts`). Exit **0**. |
| `npm run test:e2e` | **PASS** | **21 passed**, **1 skipped** (`@network` live smoke; run `BRIEFLOOP_E2E_NETWORK=1 npm run test:e2e:live`). |
| `npm run test:e2e:live` | **PASS** | `e2e/generation.spec.ts` `@network` — exit **0** (15 Dec 2026). |
| `npm run proof` | **PASS** | `fixtures/proof-output/` |
| Linux CI verify image | **PASS** | `docker build -f Dockerfile.ci-verify .` — build, tests, coverage, `RUN --network=none npm run proof`. |
| `npm run scenarios:artifacts` | **PASS** | `docs/verification/scenarios/*` |
| `npm run experiment:extraction` | **PASS** | `docs/verification/extraction-experiment-2025-12-15.json` |
| `docker compose up` + `verify:docker` | **PASS** | `http://127.0.0.1:3010` — web **healthy** after CRLF remediation (`dos2unix` + `.gitattributes`). |
| Reviewer CLI | **PASS** | `tests/reviewer-cli.test.ts`, v2/v3 fixtures (`docs/verification/v2-result-remediation.json`, `v3-result-remediation.json`). |
| Normal weekly schedule enqueue | **PASS** | `scripts/verify-normal-schedule.ts` + `tests/schedule-demo-env.test.ts`; default Compose **no** `demo-` slots without positive demo env (16 Dec 2026). |
| Scheduler demo env `0` / empty / unset | **PASS** | `src/worker/schedule-demo-env.ts`; `docker-compose.yml` default empty; regression `tests/schedule-demo-env.test.ts`. |

**E2E seed:** `e2e/global-setup.ts` → `docker compose -f docker-compose.yml -f docker-compose.e2e.yml exec worker …` with `BRIEFLOOP_E2E_FIXTURE_ROOT=/e2e-fixtures/screenshots` (mount-only; not in production image). Fixtures tagged `e2e:true`; excluded from **weekly baseline** via `baseline.ts`.

---

## 2. Base44 assignment compliance

| Requirement | Status | Classification |
|-------------|--------|----------------|
| Working public URL | **DEFERRED** | Hosted deployment |
| Demo video / email | **DEFERRED** | Submission activity |
| GitHub repo + CLI + proof | **PASS** | Local |
| SPOTTED traps | **PASS** | `SPOTTED.md` + `tests/decide-spotted.test.ts` |
| Scenarios A/B/C via shared pipeline | **PASS** | `tests/scenario-pipeline-shared.test.ts`, `run-scenario-artifacts.ts` |
| Unattended scheduler (local) | **PASS** | `docs/verification/unattended-run-2025-12-15.json`, normal schedule verify (above) |
| Independent reviewer audit fixtures | **PASS** | `fixtures/reviewer/independent-reviewer-audit-v2.json`, `v3.json` + CLI outputs |

---

## 3. Product acceptance — AC01–AC12

| ID | Status | Notes |
|----|--------|-------|
| AC01 | **PASS** (local) | `e2e/auth.spec.ts`, `e2e/artifact-auth.spec.ts`, `tests/integration/api-auth.test.ts` |
| AC02 | **PASS** (local) | `e2e/generation.spec.ts`, `e2e/session-persist.spec.ts` |
| AC03 | **PASS** (local) | `e2e/viewer.spec.ts`, `verify:seven-slide`, seeded 7-slide decks |
| AC04 | **PASS** (local) | decide/compare/extract tests + extraction experiment |
| AC05 | **PASS** | unchanged |
| AC06 | **PASS** (local) | `e2e/evidence-stale.spec.ts`, scenario C, engine paths; **partial** when capture without verified pricing rows |
| AC07 | **PASS** | `baseline-isolation.test.ts`, `e2e/deletion.spec.ts`, `presentation-delete.test.ts`; demo/replay/e2e excluded from baseline |
| AC08 | **PASS** (local) | `e2e/settings.spec.ts`, URL safety suite |
| AC09 | **PARTIAL** (local only) | **Hosted production cron not claimed.** Local weekly scheduler + unattended worker path verified (re-audit 16 Dec 2026). |
| AC10 | **PASS** | decide + reviewer CLI + v2/v3 generalization tests |
| AC11 | **PASS** | Linux Docker CI + `proof`; Docker quickstart after CRLF fix |
| AC12 | **PASS** (local E2E) | Viewer/history/export; not a formal human study |

---

## 4. Test matrix T01–T14

| Case | Status | Evidence |
|------|--------|----------|
| T01 | **PASS** | `decide.test`, scenario A |
| T02 | **PASS** | `compare.test`, scenario B |
| T03 | **PASS** (local) | `e2e/evidence-stale.spec.ts` (stale Bolt slide) |
| T04 | **PASS** (local) | `e2e/evidence-stale.spec.ts` (Replit unavailable) |
| T05 | **PASS** | `baseline-scheduled.test.ts`, `baseline-isolation.test.ts` |
| T06 | **PASS** | `baseline-scheduled.test.ts` |
| T07 | **PASS** | `extract.test`, extraction experiment |
| T08 | **PASS** | `pricing-matrix.test.ts`, evidence-stale baseline copy |
| T09 | **PASS** | `decide-spotted.test`, `source-trust.test` |
| T10 | **PASS** | schemas + reviewer CLI + v2/v3 |
| T11 | **PASS** | `scheduler-idempotency.test.ts` |
| T12 | **PASS** (local) | `url-safety-complete.test`, `integration/chromium-egress.test.ts`, `e2e/artifact-auth.spec.ts` |
| T13 | **PASS** (local) | `e2e/viewer.spec.ts` |
| T14 | **PASS** | Linux Docker offline proof |

**Remaining intentional skip:** `e2e/generation.spec.ts` `@network` in default `test:e2e` bundle (run via `test:e2e:live`).

---

## 5. Coverage (numeric)

**Vitest gate:** `npm run test:coverage` exit **0**.

| Scope | Lines | Branches | Gate |
|-------|-------|----------|------|
| All included files | **95.32%** | **81.74%** | lines ≥85%, branches ≥75% |
| `pricing-signal.ts` | **88.66%** | **73.11%** | generalization parser (remediation) |
| `decide.ts` | per-file gates | — | unchanged thresholds in `vitest.config.ts` |
| `dom-pricing.ts` (extract) | **~90%** | **~48%** | **accepted engineering limitation** (heuristic DOM paths) |

---

## 6. Security (local)

| Check | Status |
|-------|--------|
| CSRF / Origin | **PASS** — `api-auth.test.ts` |
| URL validation + DNS rebinding mocks | **PASS** — `url-safety-complete.test.ts` |
| Chromium egress integration | **PASS** — `integration/chromium-egress.test.ts` |
| Protected artifacts 401 | **PASS** — `e2e/artifact-auth.spec.ts` |
| CLI stderr hygiene | **PASS** — `safeJsonForLog` / no credential leakage in `run.ts` |
| Hosted pen-test | **DEFERRED** |

---

## 7. Baseline integrity

| Check | Status |
|-------|--------|
| Demo `scheduled_slot_key` `demo-%` excluded | **PASS** — `tests/integration/baseline-isolation.test.ts` |
| Replay `mode !== 'live'` excluded | **PASS** — same |
| E2E `frozen_config_json` `"e2e":true` excluded | **PASS** — same |
| Supplied CLI does not write live baselines | **PASS** — `tests/integration/evidence-provenance.test.ts` |

---

## 8. Scenario artifacts A / B / C

Generated via **`scripts/run-scenario-artifacts.ts`**. Parity: **`tests/scenario-pipeline-shared.test.ts`**. Provenance: **controlled**.

---

## 9. Known limitations (honest)

- Windows host `npm ci` friction (**accepted environment limitation**).
- `dom-pricing.ts` branch coverage and Replit live extraction variability (**accepted**; partial deck status when unverified).
- Full live-network manual generation bundled as optional **`test:e2e:live`**.
- End-to-end unattended worker completion with browser closed on isolated volume: **enqueue verified** via normal schedule script; prior **`unattended-run-*.json`** covers worker poll path.
- Public deployment, hosted AC09 production cron, demo video (**external / submission**).

---

## 10. Reviewer handoff

1. `docker compose up -d --build` → `npm run verify:docker`  
2. `npm run run -- --input fixtures/reviewer/independent-reviewer-audit-v2.json --output /tmp/v2.json`  
3. `npm test` && `npm run test:e2e`  
4. Read `SPOTTED.md`, this file §11.

**Password (local dev only):** README — rotate before any public exposure.

---

## 11. Independent audit remediation (15 Dec 2026)

| Finding | Resolution | Regression test | Actual result | Evidence |
|---------|------------|-----------------|---------------|----------|
| **C1** Docker entrypoint CRLF on Windows clone | `.gitattributes` (`*.sh eol=lf`), `dos2unix` + `chmod` in Dockerfile runner stage, `tests/shell-scripts-lf.test.ts` | shell LF test + fresh-clone compose | **Fixed** — `loop-web` / remediation stack **healthy**; `od -c` shebang `\n` | `.gitattributes`, `Dockerfile`, `docker compose ps` |
| **M1** Supplied pricing text generalization | Rewrote `parsePricingSignalText` normalization (per-seat, from/to order, unchanged, decimals, reject ambiguous) | `tests/pricing-signal-generalization.test.ts` + v2/v3 fixtures in repo | **Fixed** — v2 Bolt change + Lovable no-change skip; v2 sponsor rejected; v3 Lovable/Replit changes + Bolt unchanged | `docs/verification/v2-result-remediation.json`, `v3-result-remediation.json` |
| **H2** Completed deck with zero extracted pricing | `process-run.ts`: capture OK + no verified inventory → `partial`, `pricingVerified: false`, no false price-change findings | `tests/integration/run-partial-status.test.ts` | **Fixed** in worker path | integration test + `process-run.ts` |
| **H3** Supplied vs live provenance | CLI `evidence_mode: "supplied"`; baselines exclude non-live; README table | `tests/integration/evidence-provenance.test.ts` | **Fixed** | README §Evidence modes |
| **M2** CLI on Windows | Positional fallback when npm forwards paths; documented `npx tsx` fallback | `tests/reviewer-cli.test.ts` | **Fixed** — assignment command exit **0** on PowerShell | CLI runs 15 Dec 2026 |
| **M3** README release status | README **local release candidate** + verification pointers | manual | **Fixed** | `README.md` |
| **L1** CLI error handling | Zod/JSON/missing file → exit **2**, concise stderr | parser tests + manual malformed JSON | **Fixed** | `src/cli/run.ts` |
| Normal weekly scheduling (audit gap) | `verify-normal-schedule.ts` restores Mon 07:00 Asia/Jerusalem | script + JSON artifact | **Independently reproduced** enqueue at due minute | `docs/verification/normal-schedule-verify-2026-12-15.json` |
| Linux Docker verify after remediation | Rebuild `Dockerfile.ci-verify` | image build | **PASS** | `docker build -f Dockerfile.ci-verify .` exit **0** |
| Fresh-clone Docker on Windows | Independent clone + `docker compose up --build` | `tests/shell-scripts-lf.test.ts` + clone experiment | **Fixed** — web **healthy** on `127.0.0.1:3030` | `docs/verification/docker-fresh-clone-remediation.json` |
| Cloud deploy | Out of scope | — | **Deferred until deployment** | — |
| Perfect Replit extraction | Partial/unverified labeling | extraction experiment | **Accepted limitation** | `docs/verification/extraction-experiment-2025-12-15.json` |
| Re-audit scheduler `0` truthy | `schedule-demo-env.ts`; Compose default `${…:-}` | `tests/schedule-demo-env.test.ts` | **Fixed** (16 Dec 2026) | Fresh volume `briefloop-freeze-final`: **0** demo slots after 45s boot |
| Re-audit audit-n1 phrasing | “Previously … cost $…” + tier-now | `tests/pricing-signal-generalization.test.ts` | **Fixed** | Generic parser rules only |

---

## 12. Code freeze regression (16 Dec 2026)

Focused re-audit on `683fde8` → closure commits. **No hosted deployment claimed.**

| Command | Exit | Notes |
|---------|------|-------|
| `npm test` | **0** | 147 tests |
| `npm run test:coverage` | **0** | Thresholds met |
| `npm run build` | **0** | |
| `npm run proof` | **0** | |
| `npm run run` (reviewer v2) | **0** | |
| `npm run run` (reviewer v3) | **0** | |
| `docker build -f Dockerfile.ci-verify .` | **0** | |
| `docker compose up` (default env, fresh volume) | **0** | No `demo-%` scheduled_executions after boot window |
| `npm run test:e2e` | **0** | 22 passed (isolated compose `briefloop-freeze-final`, port 3050) |

**Remaining accepted limitations:** Windows host `npm ci` friction; Replit DOM extraction variability; optional `test:e2e:live` for network smoke; public URL / demo video / hosted AC09 **deferred**.