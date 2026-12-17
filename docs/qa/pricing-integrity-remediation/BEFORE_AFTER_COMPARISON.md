# Before / after (QA kit case 06)

| Signal | Before | After |
|--------|--------|-------|
| `different-intervals` | Actionable `price_change` ($20→$180, both `annual`) | **Skipped** with like-for-like interval message |
| `offer-up-to` | Skipped (parse failure) | Item `annual_billing_discount`, preserves “up to 28%” |
| `offer-student` | Skipped | Item `eligibility_discount`, student + up to 50% |
| `offer-temp` | Skipped (no prior price) | Item `limited_time_promotion`, $15 vs $25, 40%, expires 2026-10-25 |

Artifacts: `CLI_RESULTS_BEFORE/` (run `results-vn8a6x`), `CLI_RESULTS_AFTER/` (run `results-NvaQaC`).

External runner: cases `01`–`05` **PASS**, case `06` **REVIEW** (expected manual promotion review lines).