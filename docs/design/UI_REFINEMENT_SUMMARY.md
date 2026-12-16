# Briefloop UI refinement summary

## Visual direction

- Light-first workspace (`#F7F8FA` background, `#F0F1F4` sidebar, `#6058CC` accent).
- Master–detail shell: **260px** sidebar with presentation history, **New briefing**, settings footer.
- Main area: **16:9 slide canvas**, toolbar, thumbnail strip, evidence **right drawer**.
- Lucide icons; system sans stack (Inter-first, no external font CDN).
- Native `confirm()` replaced with accessible dialogs.

## Modified / added components

| Area | Files |
|------|--------|
| Design tokens | `app/globals.css`, `tailwind.config.ts` |
| Shell | `components/WorkspaceShell.tsx`, `components/BriefingSidebar.tsx` |
| Viewer | `components/BriefingViewer.tsx`, `components/CaptureImage.tsx`, `components/EvidenceDrawer.tsx` |
| Empty / gen | `components/EmptyWorkspace.tsx`, `components/GenerationProgress.tsx` |
| Settings / login | `components/SettingsForm.tsx`, `app/login/login-form.tsx` |
| UI primitives | `components/ui/button.tsx`, `dialog.tsx`, `status-badge.tsx` |
| Routing | `app/page.tsx` (redirect to latest deck), `app/briefings/[id]/page.tsx`, `app/settings/page.tsx` |
| Worker UI progress | `src/worker/process-run.ts`, `app/api/presentations/route.ts` |
| PPTX template | `src/presentation/export-pptx.ts` |
| E2E fixtures | `scripts/seed-e2e-presentation.ts` (capture assets + failed run) |
| Tests | `tests/slide-labels.test.ts`, `e2e/workspace-nav.spec.ts`, e2e selector updates |

## Removed from primary UX

- `components/HomeDashboard.tsx`, `components/AppShell.tsx` (superseded; not deleted to ease diff review).

## Screenshot / fixture fixes

- E2E seed copies **real archived verification viewport PNGs** into artifact paths and `captures` rows.
- UI shows **CaptureImage** fallback when API returns 404 (no fabricated competitor imagery).
- Replit unavailable pricing remains without screenshot (explicit placeholder).

## Verification (this pass)

| Check | Result |
|-------|--------|
| `npm run build` | Pass |
| `npm test` | 148 passed |
| `npm run test:integration` | 17 passed |
| `npm run test:coverage` | Pass (gates) |
| `npm run test:e2e` | **24 passed** (`BRIEFLOOP_E2E_URL=http://127.0.0.1:3061`, rebuilt compose) |
| `npm run proof` | Pass |

After screenshots: `docs/design/audit/after/` (see `docs/design/audit/capture-ui-after.mjs`).

## Remaining limitations

- **09 generation screenshot:** worker often finishes before capture (`after/09-generation-in-progress-NOT-CAPTURED.txt`).
- **PPTX → PNG:** LibreOffice/PowerPoint not invoked on this host; export a live deck via **Download PPTX** from a network run and rasterize locally for the contact sheet.
- **1280×800 after set:** login + sidebar history captured; re-run `capture-ui-after.mjs` with added viewer shots if needed.

*Awaiting final design approval before deployment.*