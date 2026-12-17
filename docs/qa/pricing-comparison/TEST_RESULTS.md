# Pricing comparison — test results

**Date:** 2026-12-17

| Suite | Result |
|--------|--------|
| `npm run build` | **PASS** (2026-12-17) |
| `tests/pricing-comparison-table.test.ts` | **PASS** (5) |
| `tests/integration/pptx-export.test.ts` | **PASS** |
| `npm test` | `pricing-comparison-table.test.ts` pass; pre-existing `pricing-region-union` timeout may still fail |
| `npm run test:integration` | `pptx-export.test.ts` pass |
| E2E / browser 1280–1920 | **Not run** this session |
| LibreOffice PPTX → PNG | **Not run** this session |

## New regression tests (`tests/pricing-comparison-table.test.ts`)

- Increase / decrease / unchanged / zero prior / decimals
- Incomparable monthly vs annual, per-seat vs flat
- Persisted `comparisonRows` shared by web + export helpers
- SQLite snapshot chronological prior selection
- Missing history → `—`

## Synthetic artifacts

`npx tsx scripts/generate-pricing-comparison-qa-artifacts.ts` writes:

- `synthetic-pricing-comparison.pptx`
- `synthetic-slide-model.json`

Labelled **synthetic** — not real market events.