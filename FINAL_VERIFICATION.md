# Briefloop — Final verification & release gate

**Document date:** 15 December **2026** (local, Asia/Jerusalem).  
**Verified Git revision:** **a6ddf47c9010c9e625e48f1eb2855081a1811a1a**.

**Artifact filename note:** Files such as `extraction-experiment-2025-12-15.json` keep an **original experiment label** from the first frozen run; authoritative timestamps are inside each JSON (`executedAt`, e.g. `2026-12-15T19:25:33.816Z`).

---

## 1. Regression commands (executed 2026-12-15)

| Command | Status | Result |
|---------|--------|--------|
| `npm ci` | **FAIL** | Windows `EPERM` removing `node_modules` (file in use). `npm install` used for local runs; lockfile present. |
| `npm run build` | **PASS** | Next.js production build succeeded. |
| `npm test` | **PASS** | **85** tests, **25** files (vitest). |
| `npm run test:integration` | **PASS** | Included in vitest (`tests/integration/**`). |
| `npm run test:coverage` | **PASS** | Line gate **≥85%** on `src/core/**` (see §5). Branch engineering targets **PARTIAL**. |
| `npm run test:e2e` | **PASS** | **11 passed**, **4 skipped** (see §4); reports under `docs/verification/playwright-report/`. |
| `npm run proof` | **PASS** | `fixtures/proof-output/` |
| `npm run proof:fresh-clone` | **PASS** | Clean temp clone at `5ad1d79…`, offline proof; `docs/verification/fresh-clone-proof.json` |
| `npm run scenarios` | **PASS** | `docs/verification/scenarios/*.json` |
| `npm run scenarios:artifacts` | **PASS** | Per-scenario `*-slide-model.json`, `*-briefing.pptx`, `*-run-log.json` |
| `npm run experiment:extraction` | **PASS** | `docs/verification/extraction-experiment-2025-12-15.json` (`executedAt` 2026-12-15) |
| `npm run verify:docker` | **PASS** | `http://127.0.0.1:3010` |
| `npm run verify:seven-slide` | **PASS** | Seven-slide API script |
| `npm run verify:local` | **PASS** | `verify` + `test:e2e` when Docker up |
| Reviewer CLI (independent) | **PASS** | `fixtures/reviewer/independent-cases-v1.json` via `tests/reviewer-cli.test.ts` |

---

## 2. Base44 assignment compliance (from [ASSIGNMENT_BRIEF.md](ASSIGNMENT_BRIEF.md))

| Requirement | Status | Implementation | Verification | Evidence |
|-------------|--------|----------------|--------------|----------|
| Speak with marketers (fictional) | **PASS** | `DECISIONS.md` | Documentary | Simulated episodes labelled |
| Working public URL | **DEFERRED** | — | — | Cloud not in scope |
| GitHub repo | **PASS** | `origin/main` | `git push` | https://github.com/edengby/Briefloop |
| Background + schedule | **PARTIAL** | scheduler service | Local demo | `unattended-run-2025-12-15.json` |
| Real web data (live) | **PARTIAL** | Playwright collector | Docker live runs | Extraction experiment live phase |
| `run --input … --output …` | **PASS** | `src/cli/run.ts` | Unit + CLI spawn | `npm run run` |
| Unseen inputs, no ID lookup | **PASS** | `decide()` | `reviewer-cli`, `decide.test` | Independent fixture |
| Zero-key proof / replay | **PASS** | `npm run proof` | Fresh-clone script | `fixtures/proof-output/` |
| Evidence A/B/C | **PARTIAL** | Controlled artifacts | `scenarios:artifacts` | PPTX + JSON labelled controlled |
| Decision log | **PASS** | `DECISIONS.md` | Review | Updated with experiment |
| SPOTTED.md | **PARTIAL** | Root file | Tests for pr-402, demo_key | Some rows still planned |
| Demo video | **DEFERRED** | — | — | Submission activity |

**Unavailable originals:** Full Base44 chat export and downloadable brief sample beyond repo copies; invitation email only via user-provided context in repo docs.

---

## 3. Product acceptance — AC01–AC12 (exact [PRD.md](PRD.md) wording)

| ID | Criterion (PRD) | Status | Verification | Evidence |
|----|-----------------|--------|--------------|----------|
| AC01 | Shared-password sign-in; unauthenticated cannot mutate or read protected internals | **PARTIAL** | E2E auth + API 401; CSRF tests | `e2e/auth.spec.ts`, `tests/integration/api-auth.test.ts` |
| AC02 | First use defaults; manual generation queued; survives browser close | **PARTIAL** | E2E generation reload | `e2e/generation.spec.ts` (no full browser close) |
| AC03 | Real collection; dated slides; preview + PPTX; seven slides | **PARTIAL** | seven-slide script + viewer E2E | `verify:seven-slide`, `e2e/viewer.spec.ts` |
| AC04 | Verified changes: values, evidence, action; no unsupported numerics | **PARTIAL** | Compare/decide tests + experiment | `tests/pricing-matrix.test.ts`, extraction JSON |
| AC05 | Same verified input twice → no new change; missing baseline ≠ no change | **PASS** | Compare + decide tests | `tests/compare.test.ts`, `tests/decide.test.ts` |
| AC06 | Stale/unavailable/partial/failed states accurate | **PARTIAL** | Engine paths | `process-run.ts`; scenario C artifacts |
| AC07 | Manual run ≠ weekly baseline; manual-only delete server-side | **PASS** | Integration baseline + delete | `tests/integration/baseline-scheduled.test.ts`, `presentation-delete.test.ts` |
| AC08 | Competitor add/remove future-only; unsupported marked | **PARTIAL** | Settings E2E + URL tests | `e2e/settings.spec.ts`, `tests/security/url-safety.test.ts` |
| AC09 | Unattended schedule; log; deck destination; times | **PARTIAL** | Local demo only | `unattended-run-2025-12-15.json` |
| AC10 | cases.json contract; exact-once IDs; generalization | **PASS** | decide + reviewer CLI | `tests/decide.test.ts`, `tests/reviewer-cli.test.ts` |
| AC11 | Fresh clone proof; replay labels | **PASS** | `proof:fresh-clone` | `fresh-clone-proof.json` |
| AC12 | First-time reviewer can use viewer without assistance | **PARTIAL** | E2E subset | Not full human study |

---

## 4. Test matrix T01–T14 ([TASKS.md](TASKS.md) definitions)

| Case | Status | Automated | Notes |
|------|--------|-----------|-------|
| T01 Correct price change | **PASS** | `decide.test`, scenario A | Controlled $20→$25 |
| T02 No change | **PASS** | `compare.test`, scenario B | |
| T03 Failure + prior capture | **PARTIAL** | Engine unit | No full browser-down E2E |
| T04 Failure without prior | **PARTIAL** | scenario C JSON | |
| T05 Baseline scheduled vs manual | **PASS** | `baseline-scheduled.test.ts` | |
| T06 Missed weekly slot | **PASS** | `baseline-scheduled.test.ts` | null baseline |
| T07 Plan ambiguity | **PASS** | `extract.test`, experiment misassociation checks | |
| T08 Noncomparable fields | **PARTIAL** | `pricing-matrix.test.ts` | Interval/currency cases |
| T09 Untrusted inputs | **PASS** | `decide.test`, `source-trust.test` | |
| T10 Contract / accounting | **PASS** | `schemas.test`, reviewer CLI | |
| T11 Schedule idempotency | **PASS** | `scheduler-idempotency.test.ts` | Demo slot |
| T12 Permissions / URL safety | **PARTIAL** | E2E + `url-safety*.test.ts` | Not full browser egress suite |
| T13 UI + export | **PARTIAL** | Playwright viewer/download | 4 tests skipped when no deck |
| T14 Replay fresh clone | **PASS** | `proof:fresh-clone` | |

---

## 5. Coverage (engineering targets)

**Gate (vitest):** `src/core/**` lines **≥85%** — **PASS** at **~87.3%** lines (run: 2026-12-15).

| Module area | Lines (approx) | Branches (approx) | Target | Status |
|-------------|----------------|-------------------|--------|--------|
| All `src/core/**` | 87.3% | 68.5% | 85% / 75% | Lines **PASS**; branches **PARTIAL** |
| `compare.ts` | 100% | ~96% | 95% | **PASS** |
| `decide.ts` | ~91% | ~70% | 95% / 85% | Lines **PARTIAL**; branches **PARTIAL** |
| `parse-cases.ts` | 100% | 100% | 95% | **PASS** |
| `url-safety.ts` | ~76% | ~65% | 90% security | **PARTIAL** |
| Evidence validation (`pricing-normalize`) | moderate | moderate | 95% | **PARTIAL** |

Branch gaps: `decide.ts` skip branches, `url-safety` redirect/DNS edges — add tests or accept risk in gate doc.

---

## 6. Security verification (local)

| Check | Status | Evidence |
|-------|--------|----------|
| CSRF / Origin on writes | **PASS** | `tests/integration/api-auth.test.ts` |
| Private IP / metadata URL block | **PASS** | `tests/security/url-safety.test.ts`, `url-safety-extended.test.ts` |
| DNS rebinding (mock resolver) | **PASS** | `url-safety-extended.test.ts` |
| Browser request allowlist | **PASS** | `shouldAbortBrowserRequest` tests |
| Loopback bind default | **PASS** | `docker-compose.yml` `127.0.0.1:3010` |
| Hosted / production pen-test | **DEFERRED** | — |

---

## 7. Extraction experiment reinspection

| Check | Result |
|-------|--------|
| Independent ground truth before scoring | **PASS** — `fixtures/extraction/ground-truth-labels.json` + live labels documented |
| Two live captures per counted source | **PASS** — Lovable, Bolt in JSON |
| Threshold unchanged (≥2 sources) | **PASS** |
| Misassociation regressions | **PASS** — zero violations |
| Replit | **PARTIAL** — excluded from comparable count (documented) |
| Screenshot-only ≠ extraction success | **PASS** — scored on DOM rows |

---

## 8. Unattended run reinspection

| Check | Result |
|-------|--------|
| Scheduler-only enqueue | **PASS** — demo env |
| Trigger `scheduled` | **PASS** |
| Deck + PPTX destination | **PASS** |
| `scheduled_executions` row | **PASS** |
| Honest `partial` status | **PASS** — short run; not fabricated green |
| Demo schedule restored | **PASS** |
| Isolated from weekly baseline | **PARTIAL** — demo slot key prefix |

---

## 9. Scenario artifacts A / B / C

| Scenario | Command | Artifacts |
|----------|---------|-----------|
| A — verified change (controlled) | `npm run scenarios:artifacts` | `scenario-a-*.{json,pptx}` |
| B — no change | same | `scenario-b-*` |
| C — unknown / missing baseline | same | `scenario-c-*` |

Provenance labelled **controlled** / **not live market events**.

---

## 10. Playwright E2E summary

- **11 passed**, **4 skipped** (network smoke, scheduled delete API, viewer when no deck).
- **Config:** `workers: 1` (login rate limit), reports in `docs/verification/playwright-report/`.
- **Live network:** `@network` test requires `BRIEFLOOP_E2E_NETWORK=1`.

---

## 11. Known limitations

- `npm ci` not reproducible on this Windows host (EPERM).
- Branch coverage below 75% engineering aspiration.
- Not all T03/T04/T13 paths automated end-to-end.
- Replit live extraction unstable.
- Public deployment, hosted security, demo video **DEFERRED**.

---

## 12. Remaining for deployment & submission only

1. Public URL + reviewer access check.  
2. Hosted unattended run record.  
3. Five-minute demo recording.  
4. Final email submission with links.

**Local app:** `docker compose up --build -d` → http://127.0.0.1:3010 (workspace password per README — development only).
