# Visual QA report

## Viewports requested

| Viewport | Application screenshots | Result |
|----------|---------------------------|--------|
| 1440×900 | Partial | **NOT RUN** on post-remediation pass |
| 1280×800 | Partial | **NOT RUN** on post-remediation pass |

Prior acceptance captures under `docs/qa/release-acceptance/screenshots/` (pre-remediation UI walk) — **provenance prior**, not re-shot at `391dc54`.

## Pricing imagery (post-fix)

| Asset | Dimensions | Verdict |
|-------|------------|---------|
| `artifacts/live-run-befc3450/lovable/pricing-display.png` | 1280×416 | **PASS** — full-width region |
| `artifacts/live-run-befc3450/bolt/pricing-display.png` | 1280×406 | **PASS** |
| Full-page originals | 1280×4231 / 1280×2956 | **PASS** preserved |

Contact sheets: regenerate with `docs/qa/release-acceptance/scripts/build-pricing-contact-sheets.mjs` pointing at post-fix paths (optional).

## PPTX

| Check | Result |
|-------|--------|
| File opens / size reasonable | **PASS** — `artifacts/live-run-befc3450/briefloop-briefing.pptx`, `docs/design/audit/after/live-seven-slide-download.pptx` |
| Per-slide PNG render | **BLOCKED** — no LibreOffice / PowerPoint automation on host |
| Hyperlink spot-check | **NOT RUN** (manual open required) |

## Verdict

**CONDITIONAL GO** — pricing crop defect fixed with measured evidence; full visual matrix and PPTX rasterization incomplete.