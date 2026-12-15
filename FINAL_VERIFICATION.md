# Briefloop — Final verification & release gate

**Document date:** 15 December **2026** (local, Asia/Jerusalem).  
**Verified Git revision:** `604d8e7d9b2bcda62a4ede7ecc45fe2b3556dff9` — `docs/verification/linux-ci-verify-604d8e7d.json` (Linux Docker: `npm ci`, build, **124** tests, coverage gate, `RUN --network=none npm run proof`, exit **0**).

**Local acceptance** = commands below on this machine / Linux Docker verify image. **Hosted acceptance** = public URL, hosted scheduler, submission video (explicitly out of scope for this gate).

---

## 1. Regression commands

| Command | Status | Result |
|---------|--------|--------|
| `npm ci` (Linux Docker) | **PASS** | `Dockerfile.ci-verify` stage `RUN npm ci` (Debian bookworm, Node 22). |
| `npm ci` (Windows host) | **LIMITATION** | `EPERM` on `node_modules` teardown; lockfile present; use Docker verify for reproducibility. |
| `npm run build` | **PASS** | Next.js production build. |
| `npm test` | **PASS** | **124** tests, **33** files (vitest). Exit **0**. |
| `npm run test:integration` | **PASS** | `tests/integration/**` (incl. real Chromium egress). |
| `npm run test:coverage` | **PASS** | Thresholds in `vitest.config.ts` (lines/branches + per-file gates). |
| `npm run test:e2e` | **PASS** | **21 passed**, **1 skipped** (`@network` live smoke; run `BRIEFLOOP_E2E_NETWORK=1 npm run test:e2e:live`). |
| `npm run proof` | **PASS** | `fixtures/proof-output/` |
| Linux CI verify image | **PASS** | `docker build -f Dockerfile.ci-verify .` — build, tests, coverage, `RUN --network=none npm run proof`. Evidence: `docs/verification/linux-ci-verify-<commit>.json`. |
| `npm run scenarios:artifacts` | **PASS** | `docs/verification/scenarios/*` |
| `npm run experiment:extraction` | **PASS** | `docs/verification/extraction-experiment-2025-12-15.json` |
| `docker compose up` + `verify:docker` | **PASS** | `http://127.0.0.1:3010` |
| Reviewer CLI | **PASS** | `tests/reviewer-cli.test.ts` |

**E2E seed:** `e2e/global-setup.ts` → `docker compose exec worker … seed-e2e-presentation.ts` (fixtures tagged `e2e:true`; excluded from **weekly baseline** via `baseline.ts`, not from history list).

---

## 2. Base44 assignment compliance

| Requirement | Status | Classification |
|-------------|--------|----------------|
| Working public URL | **DEFERRED** | Hosted deployment |
| Demo video / email | **DEFERRED** | Submission activity |
| GitHub repo + CLI + proof | **PASS** | Local |
| SPOTTED traps | **PASS** | `SPOTTED.md` + `tests/decide-spotted.test.ts` |
| Scenarios A/B/C via shared pipeline | **PASS** | `tests/scenario-pipeline-shared.test.ts`, `run-scenario-artifacts.ts` |
| Unattended scheduler (local) | **PASS** | `docs/verification/unattended-run-2025-12-15.json` |
| Hidden reviewer cases executed | **NOT CLAIMED** | Only independent fixture + assignment sample |

---

## 3. Product acceptance — AC01–AC12

| ID | Status | Notes |
|----|--------|-------|
| AC01 | **PASS** (local) | `e2e/auth.spec.ts`, `e2e/artifact-auth.spec.ts`, `tests/integration/api-auth.test.ts` |
| AC02 | **PASS** (local) | `e2e/generation.spec.ts`, `e2e/session-persist.spec.ts` |
| AC03 | **PASS** (local) | `e2e/viewer.spec.ts`, `verify:seven-slide`, seeded 7-slide decks |
| AC04 | **PASS** (local) | decide/compare/extract tests + extraction experiment |
| AC05 | **PASS** | unchanged |
| AC06 | **PASS** (local) | `e2e/evidence-stale.spec.ts`, scenario C, engine paths |
| AC07 | **PASS** | `baseline-isolation.test.ts`, `e2e/deletion.spec.ts`, `presentation-delete.test.ts`; demo/replay/e2e excluded from baseline |
| AC08 | **PASS** (local) | `e2e/settings.spec.ts`, URL safety suite |
| AC09 | **PARTIAL** | **Missing local verification** for production cron only; **local demo PASS** (`unattended-run-*.json`) |
| AC10 | **PASS** | decide + reviewer CLI |
| AC11 | **PASS** | Linux Docker CI + `proof`; Windows fresh-clone script secondary |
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
| T10 | **PASS** | schemas + reviewer CLI |
| T11 | **PASS** | `scheduler-idempotency.test.ts` |
| T12 | **PASS** (local) | `url-safety-complete.test`, `integration/chromium-egress.test.ts`, `e2e/artifact-auth.spec.ts` |
| T13 | **PASS** (local) | `e2e/viewer.spec.ts` (deterministic seed; no skip for missing deck) |
| T14 | **PASS** | Linux Docker offline proof |

**Previously skipped Playwright tests (now closed):** viewer without deck, scheduled delete UI, evidence-stale flows, session persist — all use `e2e/fixtures/e2e-ids.json` + global seed. **Remaining intentional skip:** `e2e/generation.spec.ts` `@network` live smoke (separate `npm run test:e2e:live`).

---

## 5. Coverage (numeric)

**Vitest gate:** `npm run test:coverage` exit **0**.

| Scope | Lines | Branches | Gate |
|-------|-------|----------|------|
| All included files | **95.86%** | **81.74%** | lines ≥85%, branches ≥75% |
| `decide.ts` | **95.27%** | **85.71%** | lines ≥90%, branches ≥85% |
| `url-safety.ts` | **90.06%** | **90%** | lines ≥90%, branches ≥80% |
| `pricing-normalize.ts` | **100%** | **85%** | lines ≥90%, branches ≥80% |
| `compare.ts` | **100%** | **96.29%** | per-file thresholds |
| `parse-cases.ts` | **100%** | **100%** | per-file thresholds |
| `dom-pricing.ts` (extract) | **89.78%** | **48.43%** | included in report; branch gap **accepted engineering limitation** (heuristic DOM paths) |

---

## 6. Security (local)

| Check | Status |
|-------|--------|
| CSRF / Origin | **PASS** — `api-auth.test.ts` |
| URL validation + DNS rebinding mocks | **PASS** — `url-safety-complete.test.ts`, `url-safety-extended.test.ts` |
| Chromium egress integration | **PASS** — `integration/chromium-egress.test.ts` (Playwright Chromium, route abort) |
| Protected artifacts 401 | **PASS** — `e2e/artifact-auth.spec.ts` |
| Hosted pen-test | **DEFERRED** |

---

## 7. Baseline integrity

| Check | Status |
|-------|--------|
| Demo `scheduled_slot_key` `demo-%` excluded | **PASS** — `tests/integration/baseline-isolation.test.ts` |
| Replay `mode !== 'live'` excluded | **PASS** — same |
| E2E `frozen_config_json` `"e2e":true` excluded | **PASS** — same |
| E2E runs visible in history API | **PASS** — by design (baseline isolation is SQL in `baseline.ts`, not history suppression) |

---

## 8. Scenario artifacts A / B / C

Generated via **`scripts/run-scenario-artifacts.ts`** (same `decide()`, `comparePricingEvidence()`, `writePptx()` as product). Parity: **`tests/scenario-pipeline-shared.test.ts`**. Provenance: **controlled** (not live market claims).

---

## 9. Known limitations (honest)

- Windows host `npm ci` friction (**accepted environment limitation**).
- `dom-pricing.ts` branch coverage (**accepted**; live variability).
- Replit live capture instability documented in extraction experiment (**accepted product/engineering limitation**).
- Full live-network E2E bundled as optional **`test:e2e:live`** (**accepted** to keep default suite deterministic/offline).
- Public deployment, hosted AC09, demo video (**external / submission**).

---

## 10. Reviewer handoff

Repository is **frozen for feature work** after release commit. Run:

1. `docker build -f Dockerfile.ci-verify .`  
2. `docker compose up -d --build` → Playwright `npm run test:e2e`  
3. Read `SPOTTED.md`, `DECISIONS.md`, this file.

**Password (local dev only):** documented in README — rotate before any public exposure.