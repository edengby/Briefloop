# Production remediation report — 2026-12-17

**Deployed app:** https://briefloop-production-68a1ee88.up.railway.app  
**Railway architecture:** single supervised Briefloop container + Firecrawl Local (see `DEPLOYMENT.md`).

## Issue matrix

| ID | Issue | Root cause | Fix | Tests |
|----|--------|-----------|-----|-------|
| P1-1 | Replit yearly vs monthly summary | OpenAI `coverageLimitations` contradicted capture; intervals not tied to detected toggle | `detectBillingToggleState`, interval reconciliation in `validate-candidates`, `reconcileCoverageLimitations` | `billing-toggle-state.test.ts`, `coverage-limitations.test.ts` |
| P1-2 | Bolt evidence-block warning with verified prices | Stale model limitation after rows validated via `row_text` / capture blob | Drop contradictory limitations when `verifiedPlanCount > 0`; `evidenceSource` on plans | `coverage-limitations.test.ts`, `pricing-validate-evidence.test.ts` |
| P1-3 | PPTX “View” not hyperlinked | Table cells were plain strings | Hyperlink options on Evidence column | `pptx-hyperlinks.test.ts` |
| P2-4 | Free/custom plan inconsistency | Normalization required interval for $0; contact rows discarded | Free $0 with evidence; contact rows in comparison table | `dom-pricing-free-zero.test.ts`, `pricing-comparison-table.test.ts` |
| P2-5 | Cropped headings | Pricing scroll offset too small | Increase scroll padding in `preparePricingCapturePage` | existing crop tests |
| P2-6 | Cloudflare homepage | Already correct | No change (preserve challenge labeling) | `capture-content-regression.test.ts` |
| P2-7 | Noisy executive summary | Raw extraction limitations copied to slide | `formatExecutiveCoverageGaps` per-competitor status | `executive-summary` via coverage tests |

## Verification status

**Remediation commit:** `71d73540d19b7aa2f76167b69fbd533b74ceffb2` on `origin/main`.

| Gate | Where verified | Result |
|------|----------------|--------|
| `npm run build` | Local | **PASS** (2026-12-17) |
| `npm test` | Local | **PASS** — 270/270 |
| `npm run test:integration` | Local | **PASS** — 20/20 |
| Railway `/api/health` | Remote | **PASS** — DB, worker, scheduler heartbeats OK (checked before/after push; redeploy may lag commit) |
| New manual briefing + PPTX hyperlinks | Railway | **Pending** — requires login; run after deploy catches `71d7354` |
| Scheduler autonomous run | Railway | **Pending** |
| Persistence across restart | Railway | **Pending** |

## Before / after (manual review items)

| Item | Before | After (expected) |
|------|--------|------------------|
| Replit summary vs toggle | Summary claimed yearly; screenshot monthly | Toggle from DOM/HTML drives intervals; contradictory limitations reconciled |
| Bolt evidence-block warning | Warning while prices shown verified | Warnings dropped when verified plan count > 0; `evidenceSource` on rows |
| PPTX Evidence column | Plain “View” text | OOXML external hyperlinks (`pptx-hyperlinks.ts` inspector) |
| Free / Enterprise rows | Lovable omitted Free; Bolt included Free | Shared policy: verified $0 free + contact/custom rows without fabricated amounts |
| Executive summary | Raw model limitations on slide | `formatExecutiveCoverageGaps` — coverage-oriented copy |

## Recommendation

**CONDITIONAL GO** for submission after:

1. Confirm Railway deployment is on `71d7354` (or later).
2. Manual production briefing + PPTX hyperlink spot-check on Railway URL.
3. One scheduled-run verification and persistence check recorded in this folder.

Do not claim full P0 complete until those three operator steps are recorded.