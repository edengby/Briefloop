# Pricing comparison table — implementation report

**Date:** 2026-12-17  
**Scope:** Compact current vs previous pricing table on competitor pricing slides (web + PPTX).

## Behavior

- **Current price:** Verified plan rows from the briefing capture (persisted on the slide at generation time).
- **Previous price:** Latest earlier verified observation from `pricing_snapshots` and/or prior briefing captures (`captures` + `slide-model.json`), strictly before the briefing timestamp. Comparable dimensions: plan, currency, display interval, billing commitment, billing basis.
- **Change:** Deterministic percent or absolute (when prior is zero); `Terms differ` when the same plan exists historically but billing dimensions do not match.
- **Immutability:** `comparisonRows` stored on each pricing slide in `slide-model.json` when the run completes. Older briefings without `comparisonRows` show current prices only and `—` for previous (no fabricated history).

## Shared model

| Layer | File |
|--------|------|
| Types + math + read path | `src/core/pricing-comparison.ts` |
| DB history resolution (server) | `src/core/pricing-comparison-build.ts`, `src/storage/pricing-history.ts` |
| Slide field | `comparisonRows` on competitor pricing slides in `src/presentation/slide-model.ts` |
| Generation hook | `src/worker/process-run.ts` |

## UI

- `components/PricingComparisonTable.tsx` replaces list rows under the screenshot in `BriefingViewer.tsx`.
- Evidence drawer supports per-row current/previous (`EvidenceDrawer.tsx`).

## PPTX

- `src/presentation/export-pptx.ts` renders a native table under the screenshot on pricing slides; speaker notes include observation timestamps.

## Replit billing display fix

- `validate-candidates.ts` uses **displayInterval** for shown `/mo` vs `/yr`, stores **billingCommitment** separately, and avoids classifying monthly UI as annual when monthly copy is present.

## Modified files

See `docs/qa/pricing-comparison/MODIFIED_FILES.md`.

## Limitations

- History quality depends on monitoring snapshots and prior verified briefings; first-run briefings show `—`.
- Visual acceptance at 1280/1440/1920 and live competitor screenshots were **not** run in this session (see `TEST_RESULTS.md`).
- LibreOffice PNG render of PPTX **not** executed here; synthetic PPTX is generated for manual inspection.