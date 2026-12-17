# Regression results

| Command | Result |
|---------|--------|
| `npm run proof` | Pass |
| `npm run build` | Pass |
| `npm run test:integration` | 20/20 pass |
| `npm test` | 216/218 pass (known flaky: `pricing-region-union` timeout) |
| `node tmp-qa-kit/review-briefloop.cjs` | 5× PASS, 1× REVIEW (case 06) |
| `tests/pricing-integrity-remediation.test.ts` | 17/17 pass |

`npm run test:e2e` not re-run in this remediation window (Playwright suite is long-running).

**Remaining limitations**

- Live captures still depend on OpenAI promotion rows + `validatePromotionCandidates`; supplied-signal promotions use the new deterministic commercial parser.
- Effective monthly equivalents are not used to justify permanent price changes (by design).
- External case `06` remains **REVIEW** until a human confirms promotion wording.