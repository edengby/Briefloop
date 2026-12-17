# Pricing accuracy audit

**Reference live run:** `7d1985dc-409d-435e-9940-5a66137d5686`  
**Extraction provider:** OpenAI `gpt-6-luna` + deterministic validation (worker env)  
**Ground truth method:** Independent review of captured HTML/screenshots in audit artifacts — **not** application output as sole source.

## Mandatory regression (fixture / unit — executed)

| Case | Verdict | Evidence |
|------|---------|----------|
| Lovable: no fictitious Teams | **PASS** | `tests/pricing-extraction-golden.test.ts` + `fixtures/regression/lovable-pricing-live-review.html` |
| Replit: Free ≠ $20 bleed | **PASS** | `fixtures/regression/replit-free-vs-paid.html` |
| Bolt Teams per-seat | **PASS** | `fixtures/regression/bolt-teams-per-seat.html` |
| Challenge page → 0 verified rows | **PASS** | `fixtures/regression/cloudflare-home-challenge.html` + validator |
| Malicious model JSON on challenge | **PASS** | same test |

## Live OpenAI (Lovable pricing only)

**Capture:** `artifacts/live-run-7d1985dc…/lovable-pricing.html`, `lovable-pricing-full.png`, `lovable-pricing-display.png`

**Independent ground truth (visible public pricing cards on capture, 2026-12-17):**

| Plan | Expected visible price | Billing basis |
|------|------------------------|---------------|
| Free | $0 | Flat |
| Pro | $25/month | Flat monthly |
| Business | $50/month | Flat monthly |
| Enterprise | Contact / no public numeric | Not in verified inventory |

**Verified application output (`slide-model.json` + OpenAI `lovable-openai-output.json` after validation):**

| Plan | price | interval | billingBasis | Verdict |
|------|-------|----------|--------------|---------|
| Free | $0 | monthly | flat_monthly | **MATCH** |
| Pro | $25 | monthly | flat_monthly | **MATCH** |
| Business | $50 | monthly | flat_monthly | **MATCH** |
| Teams | (none) | — | — | **PASS** (not invented) |

**OpenAI metadata (single logged competitor event):** ~13,726 input / ~996 output tokens; duration ~6.3s.

**Coverage limitations (honest):** Model noted monthly/yearly toggle without selected state; Enterprise volume pricing without numeric — surfaced in `coverageGaps`, not verified as $0.

### Precision / recall (Lovable pricing page, in-scope public cards)

| Metric | Value |
|--------|--------|
| Verified correct rows | 3 |
| Incorrect verified rows | **0** |
| Unsupported numerical claims in deck | **0** |
| Precision (verified) | 1.0 (3/3) |
| Recall vs in-scope visible paid/monthly cards | 1.0 (3/3; Enterprise excluded as contact) |

## Replit & Bolt (live run)

| Competitor | Capture HTTP | Content class | Verified plans | Verdict |
|------------|--------------|---------------|----------------|---------|
| Replit | ok | blocked / challenge on home & pricing labels | 0 | **PASS** (no false pricing) |
| Bolt | ok | challenge on pricing label | 0 | **PASS** (no false pricing) |

Cannot compute live precision/recall — **no verified competitor pricing content** to compare. This is a **collection reliability** failure, not an extraction false positive.

## Acceptance gate: unsupported verified numerical claims

**Result: PASS (0 unsupported verified numerics)** for run `7d1985dc…`.

## False negatives

Not exhaustively measured on live pages. Validator may reject valid rows if evidence blocks misaligned — covered partially by DOM golden fixtures; full OpenAI+validator false-negative study **NOT_RUN** on all competitors due to blocked captures.