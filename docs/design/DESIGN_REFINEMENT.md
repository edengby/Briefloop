# Briefloop — final design refinement

**Iteration:** Base44-inspired warmth + Linear-inspired workspace  
**Scope:** Visual and UX only (no decision engine, auth, or scheduler changes)

---

## 1. Implemented design system

CSS variables in `app/globals.css` (approved palette; no purple):

| Token | Value | Use |
|-------|-------|-----|
| `--background` | `#F5F3EF` | App shell |
| `--sidebar` | `#EDEAE5` | Sidebar |
| `--surface` | `#FFFFFF` | Cards, slide canvas |
| `--surface-selected` | `#FAF8F5` | Selected briefing row |
| `--foreground` | `#252525` | Primary text |
| `--muted-foreground` | `#696560` | Metadata |
| `--primary` | `#252525` | Primary buttons (charcoal) |
| `--accent` | `#F47B32` | Selection indicator, focus ring |
| `--link` | `#3656BD` | Source URLs |
| `--success` / `--warning` / `--destructive` | per spec | Status only |

**Typography:** Self-hosted Inter via `@fontsource/inter` (no CDN).  
**Icons:** Lucide.  
**Spacing:** 8px grid; sidebar 260px; toolbar ~56px (`h-14`).

---

## 2. Branding

- `components/BriefloopBrand.tsx` — lowercase **briefloop** wordmark + original slide-stack symbol (charcoal + orange dot).
- `app/icon.svg` — favicon.
- `app/layout.tsx` — title `briefloop · Brightloop`.
- Login and sidebar use shared wordmark.
- PPTX export (`src/presentation/export-pptx.ts`) — white slides, charcoal type, orange accent bar on summary, **briefloop** footer line.

---

## 3. Main UX changes

| Area | Change |
|------|--------|
| Shell | Persistent master–detail; history in sidebar with orange left border when selected |
| Home | Latest briefing default (`app/page.tsx`, `force-dynamic`) |
| Viewer | White 16:9 canvas, charcoal Download PPTX, orange thumbnail outline |
| Generation | “Generating your briefing” + `[Collected]` / `[Collecting]` / `[Waiting]` from worker JSON |
| Evidence | Right drawer ~400px, structured fields, blue links, Escape to close |
| Settings | Sidebar footer; charcoal primary actions in forms |
| Deletion | `alertdialog` confirmation; overflow menu only |
| Auth | Sign out in sidebar footer (existing `/api/auth/logout`) |

---

## 4. Modified files (primary)

`app/globals.css`, `tailwind.config.ts`, `app/layout.tsx`, `app/icon.svg`, `app/login/login-form.tsx`, `components/BriefloopBrand.tsx`, `components/BriefingSidebar.tsx`, `components/BriefingViewer.tsx`, `components/GenerationProgress.tsx`, `components/EvidenceDrawer.tsx`, `components/ui/button.tsx`, `components/ui/status-badge.tsx`, `components/ui/dialog.tsx`, `lib/presentation-display.ts`, `src/presentation/export-pptx.ts`, `e2e/*` (selectors), `tests/presentation-display.test.ts`

---

## 5. Screenshots

**After:** `docs/design/audit/after/` (run `node docs/design/audit/capture-ui-after.mjs` against a running stack).

**Before:** `docs/design/audit/before/` (prior audit).

Contact sheet: combine with ImageMagick `montage` when available (`docs/design/audit/contact-sheet-after.png`).

---

## 6. Test results

| Command | Result |
|---------|--------|
| `npm run build` | Run after pull |
| `npm test` | Includes `presentation-display.test.ts` |
| `npm run test:e2e` | **25 passed** @ `http://127.0.0.1:3061` (rebuilt compose) |
| `npm test` | **149 passed** |
| `npm run proof` | Offline proof unchanged |

---

## 7. PPTX deliverables

- **Live seven-slide deck:** export via app **Download PPTX** after a full worker run.
- **PNG render:** **LibreOffice not installed** on this host (`soffice` missing). Use PowerPoint or install LibreOffice to rasterize slides.
- **Fixture PPTX:** `docs/design/audit/after/e2e-seven-slide-fixture.pptx` (seven-slide E2E deck with real capture paths in stack). **Live network PPTX** — export via Download after `BRIEFLOOP_E2E_NETWORK=1` run.
- Proof replay remains five slides; not the default live deck.

---

## 8. Remaining limitations

- PPTX slide PNGs and contact sheet depend on local Office/LibreOffice.
- Generation screenshot timing may miss sub-second worker completion on fast hosts.
- Failed runs without decks show improved title **Briefing failed** (client-side); API title string unchanged.

---

## 9. Deviations

None from approved tokens. Orange is not used for large fills or primary CTAs (charcoal only).

**Stop:** No deployment in this phase. Await final visual approval.