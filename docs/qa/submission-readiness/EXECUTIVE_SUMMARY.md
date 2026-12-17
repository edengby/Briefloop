# Submission readiness — executive summary (post-remediation)

**Date:** 2026-12-17  
**Remediation focus:** P0 classification, pricing-region crops, stale fallback provenance, validation strictness, assignment traceability.

## Fixes delivered in this remediation

| Area | Change |
|------|--------|
| Content classification | Visible-text-first; ignore vendor names in scripts/comments (`capture-content.ts`) |
| Bolt pricing false challenge | Regression on archived `bolt-pricing-genuine.html` |
| Pricing screenshots | Union of pricing cards (Playwright clip + wider DOM band + full width crop) |
| Stale fallback | Excludes current run; requires `pricing_verified=1`; separate `currentAttemptAt` vs `staleFromCapturedAt` |
| Validation | No default monthly interval; annual/monthly evidence cross-check |
| DECISIONS.md | Documents approved Firecrawl Local + OpenAI extraction path |

## Test evidence

- **172** Vitest tests **PASS** (includes capture, crop dimension, stale provenance regressions).
- `npm run build` **PASS**.
- Prior release-acceptance regression gates re-validated after fixes.

## Verdict (pre-final isolated RC run)

| Dimension | Verdict |
|-----------|---------|
| Local application | **CONDITIONAL GO** — commit + isolated compose run pending below |
| Data integrity | **CONDITIONAL GO** — 0 unsupported numerics policy enforced; live Replit may remain blocked |
| Presentation quality | **CONDITIONAL GO** — crop width/height regressions pass; external PPTX render still required |
| Operational reliability | **CONDITIONAL GO** |
| Base44 assignment compliance | **CONDITIONAL GO** |
| Hosted submission | **NO-GO** — no public URL / hosted AC09 |

See `ENVIRONMENT_FREEZE.md` for commit SHA after `git commit` completes this remediation.