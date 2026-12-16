# Final design polish — regression report

**Date:** 2026-12-16  
**Stack:** `briefloop-design-e2e` @ `http://127.0.0.1:3061` (rebuilt after polish)

## Targeted fixes (10 areas)

| # | Area | Result |
|---|------|--------|
| 1 | Settings blank sections | **Fixed** — loading / error / ready (`settings-ready`); E2E waits on test id. Root cause on old screenshots: loading shell used lowercase `<motionContainer>` (invalid component) so ready state never rendered; plus captures taken before fetch completed. |
| 2 | PPTX export evidence | **Fixed** — seed uses `writePptx` (104 606-byte fixture). Integration `pptx-export.test.ts` + E2E download asserts ZIP structure and 7 slides. Artifact: `docs/design/audit/after/e2e-seven-slide-fixture.pptx`. |
| 3 | Summary slide composition | **Fixed** — `SummarySlideView` in viewer; export summary uses two-column layout, accent bar, generated date. |
| 4 | Empty / blocked captures | **Fixed** — shared `captureUnavailableLabel` / `captureDiagnosticNote`; homepage canvas uses pricing-style unavailable panel (`bg-sidebar`, min height). Block/challenge called out in copy. |
| 5 | History distinguishable | **Fixed** — `Weekly briefing` / `Manual briefing` + timezone-aware `Dec 21, 2026 · 07:00` secondary line. |
| 6 | Generation UI | **Fixed** — status dots, no bracket labels, no run ID; `verified` vs `collected` in worker progress; duplicate POST guarded when busy/generating. |
| 7 | Viewer loading | **Fixed** — no `Slide 0/0`; footer hidden until ready; nav disabled at ends; download disabled until loaded; load error message. |
| 8 | Evidence drawer | **Improved** — human dates via `formatBriefingDate`; compact thumbnails; viewer padding when drawer open (lg+). |
| 9 | Regression suites | See below. |
| 10 | Review artifacts | `docs/design/audit/after/*.png`, fixture PPTX, `after/pptx-slides/`, `contact-sheet-after.png` (if ImageMagick present). |

## Commands run

| Command | Outcome |
|---------|---------|
| `npm test` | **154 passed** |
| `npm run build` | **Pass** |
| `npm run test:integration` | **18 passed** (incl. new PPTX structure test) |
| `npm run test:coverage` | **Pass** (~95% stmts gate) |
| `COMPOSE_PROJECT_NAME=briefloop-design-e2e npm run test:e2e` | **25 passed** (incl. `@network` live generation smoke) |
| `node docs/design/audit/capture-ui-after.mjs` | Screenshots in `audit/after/` |
| Docker seed | `seed-e2e-presentation.ts` (top-level await → promise for tsx CJS) |

## Deliverable map

| # | Artifact | Path |
|---|----------|------|
| 1 | Stable workspace (no active generation) | `after/03-workspace-history-1440.png` or home redirect with fixtures |
| 2 | Live summary slide | `after/04-summary-slide-1440.png` |
| 3 | Competitor homepage | `after/05-competitor-homepage-1440.png` |
| 4 | Competitor pricing | `after/06-competitor-pricing-1440.png` |
| 5 | Blocked / unavailable | `after/08-partial-stale-pricing-1440.png` (stale / unavailable fixture) |
| 6 | Evidence drawer | `after/07-evidence-drawer-1440.png` |
| 7 | Settings loaded | `after/10-settings-overview-1440.png` (after `settings-ready`) |
| 8 | Seven-slide PPTX | `after/e2e-seven-slide-fixture.pptx` (Docker-seeded; live network deck via `verify-seven-slide-api.ts`) |
| 9 | Contact sheet | `after/contact-sheet-after.png` + `after/pptx-slides/pptx-slide-*.png` |
| 10 | This report | `docs/design/FINAL_REGRESSION.md` |

## Notes

- **Live seven-slide PPTX** from a full network run: run `BRIEFLOOP_BASE_URL=http://127.0.0.1:3061 npm run verify:seven-slide` after compose is healthy; validates download bytes and writes `after/live-seven-slide-download.pptx` when configured.
- **Opening PowerPoint/LibreOffice** on this host was not automated; structural validity is asserted in tests (`lib/pptx-validate.ts`).
- E2E global setup respects `COMPOSE_PROJECT_NAME` when seeding via Docker.