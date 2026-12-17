# Briefloop — Product Requirements Document

**Version:** 1.0 draft · 15 December 2026  
**Product:** Automated competitor presentation builder for Brightloop  
**Primary user:** Maya, Head of Growth (fictional discovery participant)  
**Status:** Product scope agreed; implementation and acceptance testing pending.

## 1. Problem and opportunity

According to our discovery notes, Maya spends Monday 08:30–10:30 collecting screenshots of Lovable, Replit and Bolt homepages and pricing pages and rebuilding a Google Slides deck for an 11:00 leadership meeting. She reported a previous incorrect AI-generated 30% price-cut claim that caused leadership to react. Source links next to numbers are essential. These are simulated interview observations, not real-world adoption or measured results.

The problem is repetitive collection, cropping, comparison and presentation assembly, not a lack of marketing intelligence. **Briefloop** automates preparation and leaves editorial judgment with Maya.

## 2. Goals and success criteria

- Have a usable weekly deck waiting before Monday preparation begins.
- Reduce active preparation and review time from the reported 120 minutes to **15 minutes or less** (target, not measured; 87.5% reduction if achieved).
- Provide dated source links and supporting evidence for every numerical change claim. Zero unsupported changes in the acceptance suite.
- Make uncertainty, missing runs and stale evidence obvious; never silently represent old content as current.
- Enable a first-time reviewer to complete the task and reproduce the core logic without supplying credentials.

## 3. Product scope

### P0 — Required MVP

One English-language, desktop-first, password-protected Brightloop workspace. No customer-facing chat or LLM in the UI. Live collection uses **Firecrawl Local** (primary) or configurable **Playwright** fallback; **OpenAI** may extract pricing candidates from sanitized capture only (no browsing, tools, or market knowledge). Deterministic evidence validation decides what enters comparisons. Comparison rules and fixed presentation templates are unchanged. OCR is not needed for the initial implementation. The product supports:

- Weekly unattended generation and on-demand generation via the same pipeline.
- A configurable competitor registry, initially Lovable (`https://lovable.dev/`, `https://lovable.dev/pricing`), Replit (`https://replit.com/`, `https://replit.com/pricing`), Bolt (`https://bolt.new/`, `https://bolt.new/pricing`). These are initial URLs to verify in live collection, including redirects.
- Real homepage and pricing screenshots. Homepage screenshots are not analyzed for messaging changes.
- Verified pricing changes: plan additions/removals, comparable prices, billing terms and explicitly stated usage limits. Unsupported or ambiguous fields are not inferred.
- A summary slide plus two slides per competitor (homepage and pricing), normally seven slides for the default three. The deck remains viewable even if a source is unavailable. The summary may be compacted with a count and evidence access if there are too many changes to fit; never silently hide findings in the application.
- Slide preview, downloadable PPTX (editable text and layout; website screenshots remain images), source links, evidence dialog, run details and presentation history.
- Reviewer CLI for input/output JSON, zero-key recorded-response replay, actual scheduled-run proof and acceptance tests.

### P1 — Only after P0 is complete

Optional email delivery configured in Settings: send a link to Maya and optional additional recipient(s) after a scheduled deck is available. Default off. If implemented, verify recipients, record delivery failures separately and never make the deck dependent on email delivery. Otherwise document as future scope; do not show a misleading active control.

### Explicitly out of scope

Ad analysis, launch monitoring, homepage semantic analysis, predictions, strategic pricing recommendations, daily monitoring, chat, AI-generated copy, in-app slide editing, Google Slides API, native mobile app, analytics dashboard, multi-tenancy, SSO, approval workflows, unrestricted universal scraping and custom deck design. PDF is a fallback only if PPTX export cannot be delivered; document the deviation and preserve slide viewing and download.

## 4. User experience

**Layout:** Google Slides-style viewer combined with a simple history sidebar; visual style inspired by Linear (light neutral surfaces, restrained single accent, clear type, subtle borders, visible focus and readable contrast). No chat affordances. Use an accessible desktop-first layout and a basic responsive collapse, not a mobile-specific product.

```text
+----------------------+-----------------------------------------------+
| Briefloop briefing   | Dec 14, 2026 · Weekly · Completed  [Download] |
| + New presentation   |                                               |
|                      |        Current slide (16:9)                  |
| PRESENTATIONS        |                                               |
| Dec 14 · Weekly      |                                               |
| Dec 10 · Manual  ... |                                               |
| Dec 07 · Weekly      | [1] [2] [3] [4] [5] [6] [7]                   |
|                      | View evidence · Run details     < 1 / 7 >    |
| Settings             |                                               |
+----------------------+-----------------------------------------------+
```

| Area | Behavior |
| --- | --- |
| Sign-in | Shared workspace password. Secure session; no user registration. |
| First visit | Three competitors already configured. Empty state with Generate first presentation. No onboarding wizard. |
| Sidebar | Reverse chronological history, manual/weekly distinction, status; newest selected by default. New presentation queues a manual run. |
| Viewer | One large slide; bottom thumbnail strip, previous/next controls and keyboard navigation. Download when artifact available. Evidence accessible for each change. |
| Generating | New history entry appears immediately. Progress (competitor status), navigation remains available. No browser tab must remain open. |
| Completed | All required captures and scoped verification completed; a baseline may still be absent on first run. |
| Partial | A deck is available, but a source, freshness or verification problem limits completeness. Clearly label affected slides and findings. |
| Failed | No usable deck was produced; show failure reason and safe next step. Preserve prior deck and label it as older. |
| Delete | Only manual presentations, via overflow menu and confirmation. Automatic presentations cannot be deleted through UI or API. A running presentation cannot be deleted. |
| Settings | Modal with Competitors and Schedule sections; Notifications only if implemented or explicitly labeled future. |

Competitor settings: add/edit/remove name and homepage/pricing URLs, unique internal identity; no hard-coded maximum of three. Removing a competitor stops future collection without rewriting history. A newly configured or materially changed source begins without a comparable baseline. Not every URL is extractable; report unsupported pricing extraction explicitly. Reject unsafe URLs.

Schedule settings: enabled by default, Monday 07:00, `Asia/Jerusalem` (IANA timezone); editable day/time and enable toggle. Display last scheduled attempt, next scheduled time and a missed/late run notice. Use timezone-aware computation rather than a fixed UTC offset. Manual runs do not replace or advance the weekly schedule.

## 5. Presentation specification

| Slide | Content |
| --- | --- |
| 1 — Weekly summary | Date, comparison period, verified changes (old/new values, currency, billing/usage context, evidence links), relevant next action, no-change/unknown states, stale or partial warning where applicable. First run states baseline unavailable. |
| 2, 3 — Lovable | Homepage capture, pricing capture. |
| 4, 5 — Replit | Homepage capture, pricing capture. |
| 6, 7 — Bolt | Homepage capture, pricing capture. |

Repeat the pair for every competitor configured at run start. Each capture slide includes competitor, page type, official source link, actual capture time/date, and an unambiguous freshness label if not current. Use aspect-ratio-preserving cropping to keep content readable; provide full original evidence in the app. Do not fabricate visuals for failures. The summary is plain, confident and without hype.

### Evidence dialog

For each verified change display: previous/current normalized values, plan and comparable context, captured-at timestamps, exact page links, relevant old/new screenshot regions or full captures, and calculation when applicable. Use durable captured evidence, not only the live link. For missing evidence display the reason, not an invented confidence value. No approvals or edits inside the application.

## 6. Comparison and failure rules

- Baseline = immediately preceding scheduled weekly deck/slot for the relevant series, not the latest manual deck. Manual runs compare against the latest preceding scheduled weekly baseline; scheduled runs compare against the previous scheduled weekly slot. Store baseline identity at creation. Never silently bridge a missing or failed weekly baseline; if no comparable verified observation exists, report unavailable comparison.
- Compare only successful verified observations from the relevant baseline and current capture. Match stable plan identity, currency, billing interval, pricing basis and relevant region/usage tier. Distinguish annual-billed monthly equivalents, per-seat pricing, ranges and promotional terms. Do not calculate misleading deltas. Only assert plan removal if a complete comparable plan inventory proves absence; renamed or uncertain mappings remain unresolved.
- If unchanged, say no verified relevant changes only when comparison coverage is complete for the stated scope. Separate unknown/partial from unchanged. First run establishes baseline; it does not assert a change.
- If capture fails, reuse the latest verified capture if available, labeled stale with its original date. Never use stale content as current evidence; no change claim for that source. If none exists, show an unavailable placeholder. If page capture works but extraction fails, show the current image with unverified pricing status.
- Fixed action rules: verified change → review affected competitive pricing material before leadership meeting; no change → retain existing material; unknown → manually verify source before using claims. No automatic price adjustment or unsupported business impact.
- Manual deletion must not destroy evidence referenced by retained decks. Store captures independently and enforce immutability of scheduled history.

## 7. Acceptance criteria

| ID | Acceptance criterion |
| --- | --- |
| AC01 | Shared-password sign-in works; unauthenticated requests cannot mutate settings, start runs, read protected files or access run internals. |
| AC02 | First use shows default competitors; manual generation is queued and survives closing/reopening the browser. |
| AC03 | A real collection creates dated source-linked slides, with matching preview and valid PPTX download. Default complete deck has seven slides. |
| AC04 | Verified comparable changes show correct values/calculation, evidence and actionable next step. No unsupported numerical claim. |
| AC05 | Same verified input twice yields no new pricing change; missing baseline never becomes no change. |
| AC06 | Failed collection displays stale or unavailable evidence accurately; partial/failed and missed schedule states are distinguishable. |
| AC07 | A manual run cannot become the scheduled weekly baseline. Manual-only deletion is enforced server-side. |
| AC08 | Adding/removing competitors affects future runs only; unsupported sites are explicitly marked; old decks remain intact. |
| AC09 | Scheduled run executes unattended, persists log and deck destination; evidence includes start/end time and result URL. A configured schedule alone is insufficient. |
| AC10 | `cases.json` produces contract-valid `result.json` through the same decision engine as live/replay; every signal ID is accounted for exactly once, including skipped. Unseen inputs are processed, not looked up by case ID. |
| AC11 | Fresh clone proof runs on recorded real external responses with zero keys; replay and missing recordings are explicitly labeled. Controlled no-change/failure cases are visibly labeled. |
| AC12 | A first-time reviewer can log in, navigate slides, inspect evidence, download, generate a deck, and identify uncertainty without assistance. |
| AC13 | Pricing extraction from live captures uses the approved OpenAI structured path when configured; only evidence-validated rows affect comparisons. Unverified or missing extraction never implies a price change. Pricing slides use targeted pricing-region screenshots (full-page evidence retained separately). Offline/replay tests run without an API key. |
| AC14 | Twice-daily pricing monitoring (workspace timezone, default 07:00 and 19:00) collects pricing pages only, stores immutable verified snapshots and market events (promotions + structural price changes), does not generate PPTX per monitoring run, and surfaces verified activity in Market activity and the weekly executive summary. Temporary promotions do not overwrite regular-price baselines. No link, no number. |

## 8. Definition of done and source notes

Live app URL, GitHub repository access, one-command fresh-clone proof, test CLI, short README quickstart, run log, verified result, no-change and failure evidence, short decision log, root SPOTTED.md, one live demo video no longer than five minutes (stricter email limit), single reply to original email with all CC. No claims of adoption or measured time savings without evidence.

Basis: Brightloop home assignment brief v4 (18 November 2026), invitation email, discovery notes from the simulated interviews, and the product decisions made on 15 December 2026. The original downloadable sample JSON and full later interview transcript were not available as files at drafting; confirm those against the originals before finalizing. Technical choices and acceptance thresholds are proposed, not completed results.
