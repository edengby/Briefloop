# Briefloop — UI/UX design audit (before)

**Date:** 16 December 2026  
**Application revision audited:** `3f7eae0` lineage (post code-freeze; UI unchanged in this pass)  
**Method:** Live Docker Compose (`briefloop-design-empty` port 3060, `briefloop-design-e2e` port 3061), Playwright Chromium @ 1440×900 (selected @ 1280×800). **No product code was modified.**

---

## 1. Current visual assessment

Briefloop reads as a **compact internal dark-mode tool**: functional, legible, and conservative. It is **not yet aligned** with the agreed Linear-inspired workspace model. The shell has a left rail, but **presentation history lives in the main column**, not in a persistent master sidebar. The viewer is a **narrow, form-like column** (`max-w-3xl`) rather than a full workspace canvas. Typography and color are minimal (CSS variables + Tailwind utilities) without a documented scale or component kit.

**Strengths**

- Restrained palette; no decorative gradients or marketing chrome.
- Clear primary action (“Generate briefing”) on the home view.
- Run status (`completed` / `partial`) visible in history and viewer.
- Amber copy for stale/unavailable pricing states; evidence links exposed on competitor slides.
- Borders used lightly; no heavy drop shadows.

**Gaps vs agreed direction**

- No true **master–detail** briefing list in the sidebar.
- **Settings** is a nav item mid-sidebar, not anchored at the bottom.
- **Low information density** on large viewports (unused horizontal space).
- **No icon system**; navigation and actions are text-only.
- **Evidence UI** exposes raw JSON in summary evidence (developer-facing).
- **E2E fixture** captures show broken thumbnail images (fixture URLs, not live captures)—hurts perceived polish in screenshots and demos.

---

## 2. Screenshot inventory

| ID | File | Resolution | State / notes |
|----|------|------------|---------------|
| 01 | `audit/before/01-login-1440.png` | 1440×900 | Login |
| 01 | `audit/before/01-login-1280.png` | 1280×800 | Login |
| 02 | `audit/before/02-empty-workspace-1440.png` | 1440×900 | Isolated empty DB (`briefloop-design-empty`) |
| 03 | `audit/before/03-workspace-history-1440.png` | 1440×900 | E2E fixtures: 3 briefings |
| 03 | `audit/before/03-workspace-history-1280.png` | 1280×800 | Same |
| 04 | `audit/before/04-summary-slide-1440.png` | 1440×900 | Summary slide |
| 05 | `audit/before/05-competitor-homepage-1440.png` | 1440×900 | Lovable home (fixture) |
| 06 | `audit/before/06-competitor-pricing-1440.png` | 1440×900 | Replit pricing, unavailable |
| 07 | `audit/before/07-evidence-dialog-open-1440.png` | 1440×900 | Inline extraction evidence panel |
| 08 | `audit/before/08-partial-stale-pricing-1440.png` | 1440×900 | Stale Bolt pricing (`stale` briefing) |
| 09 | — | — | **Not captured** — see `09-generation-in-progress-NOT-CAPTURED.txt` |
| 10 | `audit/before/10-settings-overview-1440.png` | 1440×900 | Settings page |
| 11 | `audit/before/11-competitor-management-1440.png` | 1440×900 | Competitor edit form open |
| 12 | `audit/before/12-schedule-settings-1440.png` | 1440×900 | Schedule section (scrolled) |
| 13 | `audit/before/13-delete-confirmation-triggered-1440.png` | 1440×900 | After Delete click; **native `confirm()` not visible** in capture |
| 14 | — | — | **Not available** — see `14-failed-run-NOT-AVAILABLE.txt` |
| 15 | `audit/before/15-multiple-presentations-1440.png` | 1440×900 | Same data as 03 (3 items) |

**Exported deck (PPTX)**

| Artifact | Notes |
|----------|--------|
| `audit/before/proof-briefing-export.pptx` | Copy of `fixtures/proof-output/proof-briefing.pptx` |
| `audit/before/pptx-slides/pptx-slide-01..07.png` | Seven viewer frames (fixture briefing); **LibreOffice / PPTX delegate unavailable** on host |
| `audit/contact-sheet.png` | Montage of the seven frames |

Capture scripts (audit-only): `docs/design/audit/capture-*.mjs`

---

## 3. Screen-specific findings

### 01 — Login (`app/login/login-form.tsx`)

| Priority | Problem | Proposal |
|----------|---------|------------|
| Medium | Tagline repeated on login and inside app shell | Keep one line on login; drop redundant product story in shell |
| Low | Centered card `rounded-lg` vs `rounded-md` elsewhere | Unify radius tokens |
| Low | No “internal tool” signpost beyond tagline | Single line: “Brightloop workspace — growth team” |

### 02 — Empty workspace (`components/HomeDashboard.tsx`)

| Priority | Problem | Proposal |
|----------|---------|------------|
| High | List empty state buried in small card; vast empty main area | Move future history into sidebar; use main pane for short “how to start” |
| Medium | Duplicate H1 “Briefloop” (shell + main) | Sidebar branding only; main shows “Briefings” |

### 03 / 15 — History list (`HomeDashboard.tsx`, `AppShell.tsx`)

| Priority | Problem | Proposal |
|----------|---------|------------|
| **Critical** | History is **not** in sidebar — conflicts with Linear master–detail spec | Sidebar: searchable briefing list; main: viewer or empty state |
| High | `max-w-2xl` wastes width on 1440px | Full-width list column in sidebar; fluid main |
| Medium | Status + timestamp low emphasis | Secondary line with tabular nums; optional status pill |
| Medium | Delete/Download stacked per row | Icon + label actions; scheduled rows clearly non-deletable |
| Low | “E2E fixture briefing” duplicate titles | Real runs use dated titles (product already does for live) |

### 04 — Summary slide (`app/briefings/[id]/page.tsx`)

| Priority | Problem | Proposal |
|----------|---------|------------|
| High | Summary content is plain paragraphs; leadership scan hard | Structured bullets: changes / no-change / partial warning |
| Medium | “Run status” as debug string | Human label: Completed / Partial + tooltip with run id |
| Low | No slide index “1 / 7” | Add compact slide counter |

### 05–06 — Competitor slides (`SlideBody`)

| Priority | Problem | Proposal |
|----------|---------|------------|
| High | Screenshot area depends on capture API; fixtures show broken thumbs | Placeholder illustration when image 404 |
| Medium | Plan list plain `<li>`; no verified/unverified distinction | Icons or labels from `pricingVerified` |
| Medium | Long `sourceUrl` competes with screenshot | Truncate with copy; full URL in evidence panel |

### 07 — Evidence (`SlideBody` inline panel)

| Priority | Problem | Proposal |
|----------|---------|------------|
| **Critical** | Summary evidence renders `JSON.stringify(change)` | Table: plan, before, after, source, confidence |
| High | Not a modal/dialog — inconsistent with “evidence dialog” spec | Focus-trapped panel or side sheet |
| Medium | “Close” is unstyled text | Secondary button |

### 08 — Partial / stale (`stale` fixture)

| Priority | Problem | Proposal |
|----------|---------|------------|
| Medium | Amber text easy to miss | Status strip under slide title |
| Low | Stale date ISO raw | Formatted relative + absolute |

### 09 — Generation in progress

| Priority | Problem | Proposal |
|----------|---------|------------|
| — | **Not captured** (worker finished &lt;500ms) | Seed `queued` run in E2E-only workspace or slow mock for audit |
| Medium | Progress only in banner | Per-competitor steps in list + sidebar |

### 10–12 — Settings (`components/SettingsForm.tsx`)

| Priority | Problem | Proposal |
|----------|---------|------------|
| High | Settings is separate page, not sidebar footer | Settings drawer or bottom nav item opening panel |
| Medium | Competitor + schedule one long scroll | Tabs: Competitors | Schedule |
| Medium | Raw number hour input | Time picker aligned to timezone |
| Low | Primary buttons all solid blue | Primary for Save; secondary for Add |

### 13 — Delete confirmation

| Priority | Problem | Proposal |
|----------|---------|------------|
| High | Native `confirm()` — not brandable, poor a11y | In-app dialog component |
| — | Screenshot only shows post-click instant | Re-capture with Playwright `dialog` handler + styled modal after UI fix |

### 14 — Failed run

| Priority | Problem | Proposal |
|----------|---------|------------|
| — | **No failed run** in E2E seed | Add labeled fixture `e2e-failed-briefing` for QA only |
| Medium | Unknown list styling for `failed` | Distinct error state + retry guidance (copy only) |

### 1280×800

| Priority | Problem | Proposal |
|----------|---------|------------|
| Medium | Only login + history at 1280; viewer not re-shot | Re-capture 04–08 at 1280 before implementation |
| Low | Sidebar fixed `w-56` may squeeze main | Collapsible sidebar under ~1280 |

---

## 4. Presentation (PPTX) assessment

**Source:** `fixtures/proof-output/proof-briefing.pptx` (copied to audit folder). **Rasterization:** in-app viewer frames (`pptx-slides/*.png`) because ImageMagick has no PPTX delegate and LibreOffice was not installed.

| Topic | Finding |
|-------|---------|
| Composition | Text-led slides; screenshot right-aligned when `imagePath` exists (`export-pptx.ts`) |
| Typography | pptxgen defaults (24pt title, 12–14pt body); not matched to app UI |
| Screenshots | Fixed box 4.2×2.4 in — may crop awkwardly |
| Source links | Blue URL text on slide — good |
| Evidence | Plan lines only; snippets not on slide |
| Verified vs unverified | “No verified plans extracted” string; partial warning in amber on summary |
| Leadership summary | Useful copy paths; needs stronger hierarchy when findings exist |

| Priority | Problem | Proposal |
|----------|---------|------------|
| Medium | Visual mismatch web vs deck | Shared type scale / accent hex |
| Medium | Empty image area when capture missing | “Capture unavailable” block on slide |
| Low | Montage thumbnails empty for fixture | Use scenario A PPTX with real images for marketing |

---

## 5. Design system (as implemented)

| Token | Implementation | Notes |
|-------|----------------|-------|
| **Fonts** | System stack via Tailwind default sans | No `font-family` in `globals.css` |
| **Type scale** | Ad hoc: `text-2xl`, `text-xl`, `text-lg`, `text-sm`, `text-xs` | No line-height scale |
| **Colors** | `globals.css` HSL vars: background, foreground, card, border, muted, accent | **Dark only** — no light theme |
| **Spacing** | Tailwind spacing (p-8 main, p-4 sidebar, gap-1/2/4) | Not documented |
| **Radii** | `rounded-md`, `rounded-lg` mixed | |
| **Shadows** | None significant | Aligns with direction |
| **Icons** | None | |
| **Buttons** | Accent fill primary; `border border-border` secondary | |
| **Inputs** | `border-border bg-transparent` | Focus ring not customized |
| **Dialogs** | None — inline bordered `div` | |
| **Sidebar** | `w-56`, `border-r`, static nav | Not resizable |
| **Status** | Text + amber/red utility colors | No badge component |
| **Viewer** | Thumbnail strip + Prev/Next | Keyboard arrows supported |

**Inconsistencies**

- Product name appears in sidebar **and** main H1.
- Login card `rounded-lg` vs buttons `rounded-md`.
- Evidence panels use `<pre>` JSON vs extraction snippets as `<pre>` text.
- Settings competitors use bordered cards; home list uses divided list.

**Primary files**

- `app/globals.css` — tokens  
- `tailwind.config.ts` — color mapping  
- `components/AppShell.tsx` — shell  
- `components/HomeDashboard.tsx` — home / history  
- `app/briefings/[id]/page.tsx` — viewer  
- `components/SettingsForm.tsx` — settings  
- `src/presentation/export-pptx.ts` — deck export  

---

## 6. Prioritized recommendations

| Priority | Theme | Action |
|----------|-------|--------|
| **Critical** | Information architecture | Sidebar briefing list + main viewer (master–detail) |
| **Critical** | Evidence UX | Replace JSON dump with structured evidence table |
| **High** | Layout width | Remove `max-w-2xl` / `max-w-3xl` constraints on desktop |
| **High** | Settings placement | Footer settings control per spec |
| **High** | Delete flow | Replace `confirm()` with app dialog |
| **Medium** | Design tokens | Document type, space, radius in one CSS layer |
| **Medium** | Status UI | Pills for completed / partial / failed / in-progress |
| **Medium** | Thumbnails / placeholders | Fix broken fixture captures; empty states |
| **Medium** | 1280×800 pass | Full screenshot set at second breakpoint |
| **Low** | Icons | Lucide-style 16px for nav and actions |
| **Low** | PPTX parity | Align export fonts/colors with app tokens |

---

## 7. Proposed visual direction (refinement, not redesign)

- **Linear-inspired workspace:** dark neutral shell (`222 47% 6%` background is acceptable), **sidebar list of briefings** with active row highlight, **main viewer** with slide strip bottom or left.
- **Typography:** single sans (e.g. Inter if added later), 13px body / 15px section / 11px meta; tabular nums for dates.
- **Accent:** keep current blue (`--accent`) for one primary action per pane.
- **Density:** tighten vertical rhythm in sidebar; increase useful width for screenshots.
- **Motion:** none or &lt;150ms opacity only (per avoidance of unnecessary animation).

---

## 8. Estimated implementation complexity

| Workstream | Effort | Risk |
|------------|--------|------|
| Master–detail shell refactor | **L** (2–4 days) | Medium — touches routing and layout |
| Evidence panel / table | **M** (1–2 days) | Low — presentation only |
| Tokens + button/input pass | **S** (0.5–1 day) | Low |
| Dialog + delete | **S** (0.5 day) | Low |
| Status pills + empty states | **S** (1 day) | Low |
| PPTX style alignment | **S** (1 day) | Low |
| E2E fixture visuals (captures) | **S** (0.5 day) | Low — test data only |

**Total (UI-only, no logic changes):** roughly **5–8 engineering days** after approval.

---

## 9. Constraints acknowledged

No changes were made to business logic, scheduling, auth, evidence engine, or tests in this phase. Awaiting **explicit approval** before any UI implementation.

---

*Screenshots: `docs/design/audit/before/` · Contact sheet: `docs/design/audit/contact-sheet.png`*