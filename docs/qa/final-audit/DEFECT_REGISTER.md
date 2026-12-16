# Defect register — QA closure (release freeze)

**Updated:** 2026-12-16 (post-remediation)  
**Release candidate:** clean commit recorded in `FINAL_UI_QA_REPORT.md`

| ID | Sev | Summary | Status |
|----|-----|---------|--------|
| QA-DEF-001 | P1 | E2E fixture captures missing in Docker | **FIXED** — `docker-compose.e2e.yml` mount + seed `BRIEFLOOP_E2E_FIXTURE_ROOT`; `e2e/capture-fixtures.spec.ts` + `tests/integration/e2e-seed-captures.test.ts` |
| QA-DEF-002 | P2 | Settings modal vs page | **ACCEPTED** — documented in `DECISIONS.md` |
| QA-DEF-003 | P3 | Briefing vs presentation copy | **ACCEPTED** — documented in `DECISIONS.md` |
| QA-DEF-004 | P2 | Capture 404 console noise on fixtures | **FIXED** with DEF-001 |
| QA-DEF-005 | P3 | Dirty-tree audit | **CLOSED** — reproducible commit + clean-checkout verification |
| QA-DEF-006 | — | PPTX binary render on audit host | **NOT APPLICABLE** — `artifacts/live-seven-slide-final.pptx` supplied for external render |
| QA-DEF-007 | — | Hosted AC09 | **BLOCKED** (deferred) |
| QA-DEF-008 | — | Maya usability study | **NOT APPLICABLE** |

## P0 — independent live PPTX review (2026-12-16)

| ID | Sev | Summary | Status |
|----|-----|---------|--------|
| QA-DEF-P0-001 | P0 | Lovable Teams $25 mis-association | **FIXED** — plan-anchor segmentation in `dom-pricing.ts`; fixture `fixtures/regression/lovable-pricing-live-review.html` |
| QA-DEF-P0-002 | P0 | Missing per-seat billing (Bolt Teams) | **FIXED** — `billingBasis` on rows + compare unit guard + deck display |
| QA-DEF-P0-003 | P0 | Blocked/challenge pages labeled “Current capture” | **FIXED** — `capture-content.ts` + `process-run.ts` status/freshness |
| QA-DEF-P0-004 | P0 | Cloudflare tokens in source URLs | **FIXED** — `lib/source-url.ts` |
| QA-DEF-P0-005 | P0 | PPTX image stretch | **FIXED** — aspect-preserving placement in `export-pptx.ts`; pricing display crop in collector |

## Summary semantics fix

**Issue:** Summary could show “no verified pricing changes” while baseline was unavailable (`noVerifiedChanges` before `first_run` in UI).

**Fix:** `SummarySlideView.tsx` + `export-pptx.ts` + E2E fixture seed (`noVerifiedChanges: false` on `first_run`). Verified by `e2e/acceptance-ui.spec.ts` [BASE-07] and `e2e/evidence-stale.spec.ts`.

## Open / follow-up (non-blocking)

| ID | Sev | Note |
|----|-----|------|
| QA-FUP-001 | — | **CLOSED** — `e2e/settings.spec.ts [COMP-05]` |
| QA-FUP-002 | P2 | `ERROR-05`/`ERROR-06` worker stop UI recovery — ops test not in automated e2e |