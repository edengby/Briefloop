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

| Gate | Where verified | Result |
|------|----------------|--------|
| `npm test` + integration | Local | Run in CI commit |
| Production build | Local `npm run build` | Run in CI commit |
| Railway `/api/health` | Remote | Manual curl after deploy |
| New manual briefing + PPTX | Railway | **Pending** post-deploy manual run |
| Scheduler autonomous run | Railway | **Pending** operator window + restore schedule |
| Persistence across restart | Railway | **Pending** operator |

## Recommendation

**CONDITIONAL GO** for submission after:

1. Redeploy from `main` with this remediation commit.
2. Manual production briefing + PPTX hyperlink spot-check on Railway URL.
3. One scheduled-run verification and persistence check documented in this folder.

Do not claim full P0 complete until those three operator steps are recorded.