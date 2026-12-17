# Defect remediation report

## P0-001 — Pricing screenshot regions

**Root cause:** `estimatePricingVerticalBand()` mapped cheerio DOM node indices to vertical fractions on the full-page PNG. FAQ blocks and broad `[class*="pricing"]` matches sit at unrelated indices, producing ~1280×416 crops of FAQ/cookie while full-page PNGs remained correct.

**Fix:**

- `src/collectors/pricing-crop-layout.ts` — rendered-text band capped before FAQ; Playwright layout union with FAQ/cookie exclusion; semantic validation; full-page fallback labeled `site_fallback`.
- `src/collectors/pricing-clip-browser.ts` — shared in-page clip heuristic for live Playwright collection.
- Firecrawl and Playwright collectors call unified `cropPricingPresentationScreenshot()`.
- Tests: `tests/pricing-crop-semantic.test.ts`, updated union tests.
- Tool: `npx tsx scripts/regenerate-pricing-crops.ts <run-dir>`.

**Evidence in package:** `artifacts/pricing-crop-comparison/live-run-07d84f84/` (full, overlay, corrected display).

## P0-002 — Promotion integration

- `validatePromotionCandidates` tolerates primary evidence clause when model appends FAQ prose (Bolt “up to 28%”).
- `tests/promotion-archive-integration.test.ts` traces archived Lovable/Bolt OpenAI JSON through validation and `upsertPromotionEvent`.

## P1-001 — E2E settings

- `data-testid="settings-monitoring-enabled"` and `settings-weekly-enabled` on Settings form.
- `e2e/settings.spec.ts` uses distinct toggles; adds persistence test.

## P1-003 — Prompt injection (extraction)

- `validateExtractionCandidates` requires verified price in captured HTML/rendered text, not model-provided evidence alone.
- `tests/extraction-prompt-injection.test.ts`.

## Not remediated in this pass

- Promotion-week scenario (P0-003).
- Scheduler-triggered monitoring/weekly on RC (P0-004).
- Full E2E / visual matrix / fresh-install freeze (P1-002, P1-004).