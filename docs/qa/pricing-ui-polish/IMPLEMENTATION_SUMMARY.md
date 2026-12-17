# Implementation summary — pricing UI polish

## Application

| Area | Change |
|------|--------|
| Layout | `BriefingViewer` pricing slides: `PricingSlideHeader` → `PricingComparisonTable` → `PricingCapturePreview` |
| Table | Redesigned `PricingComparisonTable.tsx` (card, header band, change icons, per-row timestamps when needed) |
| Formatting | `src/core/format-display-price.ts`; `formatPriceCell` delegates here |
| Legacy rows | `normalizePriceDisplayString()` at render time for immutable briefings |
| Comparison build | `currentPriceSublines`, `changeAmountLabel` on persisted rows |
| Change math | Zero baseline → `First observation` (no percent) |

## PowerPoint

- `export-pptx.ts`: table at y≈1.2 full width; screenshot below with `containRect`; normalized price text; five columns including Evidence.

## Tests

- `tests/pricing-display-format.test.ts` — formatting regression examples
- Updated `tests/pricing-comparison-table.test.ts` — zero baseline
- `tests/integration/pptx-export.test.ts` — still passes

## Out of scope (unchanged)

- Collection engine, weekly baseline logic, scheduling, crop heuristics (`pricing-crop-layout.ts`).