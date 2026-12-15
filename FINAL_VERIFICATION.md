# Briefloop — Final local verification (15 December 2026)

This document records **executed** verification on the implementation branch. Public cloud deployment and hosted unattended runs remain **deferred** by plan.

## A. Assignment compliance matrix (summary)

| Requirement | Status | Verification | Evidence | Gap |
|-------------|--------|--------------|----------|-----|
| Speak with marketers (simulated) | Documented | DECISIONS.md | Simulated episode | No repo transcript |
| Working hosted URL | Deferred | — | — | Cloud phase |
| GitHub repo | Done | `git push` | https://github.com/edengby/Briefloop | Reviewer access confirm |
| Real public collection | Partial | Docker live run | `docs/verification/docker-seven-slide-2025-12-15.json` | Extraction experiment incomplete |
| Reviewer CLI | Done | `npm run run` | `fixtures/proof-output/cli-sample-result.json` | Hidden reviewer cases N/A |
| Exact-once signal accounting | Done | `npm test -- decide` | `tests/decide.test.ts` | — |
| Zero-key proof | Partial | `npm run proof` exit 0 | `fixtures/proof-output/` | No full replay deck bundle |
| Unattended schedule | Partial | Scheduler in Compose | `src/worker/scheduler.ts` | Demo slot not executed in this pass |
| `[brightloop:kelp]` / `TIDEMARK_CONFIG` | Done | Docker worker logs | worker startup | — |
| DECISIONS / SPOTTED | Updated | Docs | This file + SPOTTED | Experiment thresholds pending full run |

## B. Product acceptance (AC01–AC12) — local

| AC | Status | Evidence |
|----|--------|----------|
| AC01 Auth | Verified | `npm run verify:docker`, middleware 401 |
| AC02 Generate + queue | Verified | `npm run verify:seven-slide` |
| AC03 Seven slides | Verified | seven-slide API script, summary + 6 captures |
| AC04 Evidence pricing | Partial | `compare.ts`, summary findings; field validation partial |
| AC05 Baseline rules | Partial | `baseline.ts`, manual vs scheduled ID; limited fixture tests |
| AC06 History / delete | Partial | History API; DELETE manual API; UI delete not wired |
| AC07 Stale/unavailable | Partial | `process-run.ts` stale fallback paths |
| AC08 Competitor URLs | Partial | CRUD API + validateUrl; Settings list-only UI |
| AC09 Unattended | Partial | Scheduler service; demo env documented |
| AC10 CLI contract | Verified | decide + schemas tests |
| AC11 Proof | Partial | `npm run proof` recorded extract + decide |
| AC12 UX | Partial | Viewer thumbs + evidence dialog on summary; Playwright pending |

## C. Test report (executed)

| Suite | Command | Result |
|-------|---------|--------|
| Unit | `npm test` | **34 passed**, 0 failed |
| Build | `npm run build` | **Pass** |
| Proof | `npm run proof` | **Pass** (exit 0) |
| Docker auth | `npm run verify:docker` | Pass on `:3010` |
| Live 7-slide | `npm run verify:seven-slide` | Pass (~15s, all captures ok) |
| Playwright E2E | `npm run test:e2e` | **Not implemented** (script missing) |
| Coverage | `npm run test:coverage` | **Not run** (@vitest/coverage-v8 not configured) |

## D. Artifacts

| Artifact | Path |
|----------|------|
| Assignment CLI output | `fixtures/proof-output/assignment-sample-result.json` |
| Proof log | `fixtures/proof-output/run-log.json` |
| Docker 7-slide record | `docs/verification/docker-seven-slide-2025-12-15.json` |
| UI screenshots (Bolt slice) | `docs/verification/ui-*.png` |
| Git commit | `main` after local release pass |

## E. Remaining before submission

1. Playwright E2E suite against Docker (T01–T14 mapping).
2. Full extraction experiment per DECISIONS §4 with frozen labels + double capture report.
3. Local unattended scheduled run record (`BRIEFLOOP_SCHEDULE_DEMO_MINUTES`).
4. Competitor add/edit UI, manual delete in UI, per-competitor progress display.
5. Coverage thresholds and `npm run verify` green including E2E.
6. Public deploy + hosted unattended evidence.
7. Five-minute demo video.

**Local app URL:** http://127.0.0.1:3010 — `docker compose up --build -d`