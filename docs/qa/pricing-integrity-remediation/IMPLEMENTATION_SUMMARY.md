# Implementation summary

| Area | Change |
|------|--------|
| `src/core/pricing-signal.ts` | Per-amount interval and currency; multi-plan rejection; EUR/USD in `was` clauses |
| `src/core/pricing-billing-compat.ts` | Shared skip reasons for interval, currency, billing basis |
| `src/core/signal-commercial.ts` | Deterministic commercial / promotion classifier for supplied text |
| `src/core/commercial-actions.ts` | Maya copy for promotion items (preserves “up to”, student eligibility) |
| `src/core/decide.ts` | Commercial offers first; billing guard; only verified `price_change` items |
| `src/core/pricing-intelligence.ts` | `plansFromSuppliedClaim` uses separate intervals/currencies per side |
| `tests/pricing-integrity-remediation.test.ts` | 17 grouped cases covering 26+ scenarios |