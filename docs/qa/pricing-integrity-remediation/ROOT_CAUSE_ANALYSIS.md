# Root cause analysis

## P0 — Incorrect billing interval association

**Symptom:** Signal text `Core plan shown at $180/year (was $20/month last week).` produced a verified `price_change` with both `previous.interval` and `current.interval` set to `annual`.

**Cause chain:**

1. `parsePricingSignalText` derived a **single** billing interval from the **entire** signal string (`intervalFromContext`), so `/year` anywhere (including the current price) overwrote `/month` in the historical clause.
2. `plansFromSuppliedClaim` copied that one interval onto **both** baseline and current plan rows.
3. `comparePricingEvidence` therefore saw matching intervals and emitted `price_change`.
4. `decide()` took the first compare row without rejecting interval-incompatible pairs and without consulting a billing-compatibility guard.

**Fix:** Parse intervals **per amount** (adjacent `/month` vs `/year`), attach `currentInterval` and `previousInterval` separately, run `incompatibleBillingSkipReason()` before compare, and only emit `price_change` from compare rows of kind `price_change` (never `interval_change` alone).

## P0 — Promotion detection missing in reviewer file mode

**Symptom:** Annual, student, and temporary promotion signals were skipped as “could not parse plan” or “no comparable prior price.”

**Cause:** `decide()` only handled **permanent** price-change parsing via `parsePricingSignalText`, which requires a plan + numeric ladder. Offer copy without a two-sided permanent price was forced into that path and rejected.

**Fix:** Added `parseCommercialOfferSignal()` and `assignmentItemFromCommercialOffer()` on the same `decide()` path **before** price-change parsing. Promotions use distinct `change_type` values (`annual_billing_discount`, `eligibility_discount`, `limited_time_promotion`).