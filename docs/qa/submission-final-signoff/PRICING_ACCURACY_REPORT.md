# Pricing accuracy — display crop (P0-001)

## Root cause

| Path | Mechanism | Failure mode |
|------|-----------|--------------|
| Firecrawl (primary) | `dom_fraction` crop from `collectPricingCardNodeIndices` | FAQ / cookie nodes matched pricing heuristics → wrong Y band |
| Playwright fallback | Broad `[class*="pricing"]` union | Same risk without FAQ exclusion |

## Correction (live-run-07d84f84 archived artifacts)

Regenerated with `scripts/regenerate-pricing-crops.ts`:

| Competitor | Method | Y band (fraction of full height) |
|------------|--------|----------------------------------|
| Lovable | `rendered_text_fraction` | 0.052 – 0.577 |
| Bolt | `playwright_locator` | 0.312 – 0.613 |
| Replit | `site_fallback` | Full page (blocked / no card crop) |

## Semantic regression

`tests/pricing-crop-semantic.test.ts` asserts archived HTML bands and crops include plan names/prices/toggles and exclude “Frequently asked questions”.

## Comparison artifacts

See `artifacts/pricing-crop-comparison/live-run-07d84f84/`:

- `*-pricing-full.png` — original
- `*-pricing-region-overlay.png` — detected region
- `*-pricing-display.png` — corrected crop