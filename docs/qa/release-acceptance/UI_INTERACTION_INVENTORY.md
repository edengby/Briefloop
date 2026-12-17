# Briefloop — interactive element inventory

**Release acceptance (2026-12-17):** Prior inventory below; this audit re-ran Playwright **41/41** applicable e2e tests with `docker-compose.e2e.yml` overlay (`logs/playwright-e2e-full.log`). Individual control IDs were not all manually re-executed.

**Baseline inventory audit date:** 2026-12-16 (closure)  
**Build under test (baseline):** Docker `briefloop-qa-final-audit` @ `http://127.0.0.1:3072` (e2e compose overlay)  
**Git (baseline):** committed release candidate — see `docs/qa/final-audit/FINAL_UI_QA_REPORT.md`

Legend: **PASS** = verified in browser during audit or Playwright E2E on same stack; **FAIL** = incorrect behavior; **BLOCKED** = not re-tested in this pass; **N/A** = not present.

| ID | Screen | Location | Label / a11y name | PRD expectation | Actual | Coverage | Result |
|----|--------|----------|-------------------|-----------------|--------|----------|--------|
| LGN-01 | Login | Center card | Password (`#briefloop-password`) | Shared password field | Works; required validation | AUTH-02,04 | PASS |
| LGN-02 | Login | Password row | Show/Hide password | Toggle visibility | Toggles `type` text/password | AUTH-05 | PASS |
| LGN-03 | Login | Primary | Sign in | Submit valid/invalid password | Error on bad password; redirect on good | AUTH-03,04 | PASS |
| LGN-04 | Login | Form | Enter key | Submit form | Works when focused on field | AUTH-06 | PASS (E2E login flow; manual runner logged out before retest) |
| SB-01 | Sidebar | Top | New briefing | Queue manual run | POST /api/presentations; disables while generating | GEN-01 E2E | PASS |
| SB-02 | Sidebar | List | Briefing rows | History + selection | Weekly/Manual labels + timezone secondary | HIST-05 polish | PASS |
| SB-03 | Sidebar | Row | Status badge | Show run status | completed/partial/failed/queued/running | E2E | PASS |
| SB-04 | Sidebar | Row | Presentation actions (⋮) | Download/delete manual only | Menu opens; scheduled hidden delete | DEL-01 E2E | PASS |
| SB-05 | Sidebar | Footer | Settings | Open settings | Navigates to `/settings` | COMP-01 | PASS |
| SB-06 | Sidebar | Footer | Sign out | End session | Redirects to login; API 401 after | AUTH-10 | PASS |
| VW-01 | Viewer | Header | Download PPTX | Download when deck ready | Disabled until model loaded; link when ready | PPTX-02 | PASS |
| VW-02 | Viewer | Footer | Slide thumbnails | Select slide | 7 buttons with `aria-label` Slide N: … | VIEW-02 E2E | PASS |
| VW-03 | Viewer | Footer | Previous / Next | Keyboard + buttons | Disabled at ends | VIEW-06,07 E2E partial | PASS |
| VW-04 | Viewer | Canvas | Screenshot / unavailable | Show capture or labeled unavailable | Fixture mounts + `capture-fixtures.spec.ts` PNG render | VIEW-11 | PASS |
| VW-05 | Viewer | Competitor slide | Source link | External official URL | Opens in new tab | VIEW E2E | PASS |
| VW-06 | Viewer | Pricing slide | View evidence | Open evidence drawer | Opens drawer with pricing rows | EVID-01 E2E | PASS |
| VW-07 | Viewer | Summary | View verified evidence | Summary findings | Shown when findings exist on live decks | E2E live/fixture | PASS (where data exists) |
| VW-08 | Viewer | Canvas | Open full-size screenshot | Lightbox | Opens overlay; Escape closes | E2E viewer | PASS |
| EV-01 | Evidence drawer | Header | Close evidence | Close panel | Button + backdrop click | EVID-11 E2E | PASS |
| EV-02 | Evidence drawer | — | Escape | Close drawer | Closes | EVID-12 E2E | PASS |
| ST-01 | Settings | Competitors | Add competitor | Open dialog | Modal dialog with fields | COMP-03 E2E partial | PASS |
| ST-02 | Settings | Row | Edit (pencil) | Edit competitor | Opens dialog prefilled | COMP-08 / screenshot 13 | PASS |
| ST-03 | Settings | Row | Remove (trash) | Confirm removal | ConfirmDialog | COMP-16 + COMP-05 cleanup | PASS |
| ST-04 | Settings | Schedule | Enable checkbox | Toggle weekly schedule | Persists on save | SCHED-02 E2E | PASS |
| ST-05 | Settings | Schedule | Save schedule | Persist timezone/time | Save button + message | SCHED-05 / screenshot 14 | PASS |
| ST-06 | Settings | Load | (implicit) | Show loading/error/ready | `settings-ready` test id | COMP-01 | PASS |
| EM-01 | Empty workspace | Center | Generate first briefing | Start first run | Queues run | EMPTY-05 | BLOCKED (E2E stack always seeded; see screenshot 02 note) |
| DL-01 | Delete dialog | Modal | Cancel / Delete | Confirm manual delete | Styled ConfirmDialog | DEL-03 E2E | PASS |
| GN-01 | Generation panel | Sidebar | Generating your briefing | Per-competitor status dots | Waiting/Collecting/Collected/Verified | GEN-05 E2E | PASS |

## Requirements mismatches (inventory notes)

| Topic | PRD | Implementation | Severity |
|-------|-----|----------------|----------|
| Settings surface | Modal with sections | Dedicated `/settings` route | P2 |
| Primary CTA copy | "New presentation" / "Generate first presentation" | "New briefing" / "Generate first briefing" | P3 |
| Notifications | Only if implemented | Not shown | N/A (P1 future) |

## Decorative / non-functional

- Briefloop wordmark icon: decorative (`aria-hidden` on brand mark) — **N/A**
- Generation status dots: decorative pulse on collecting — **PASS** (paired with text label)