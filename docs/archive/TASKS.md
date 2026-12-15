# Briefloop — Development tasks

**Source of truth** for implementation order, dependencies, and progress.  
[IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) is a high-level mirror only — when in conflict, follow this file.

**Assignment rules and I/O contract:** [ASSIGNMENT_BRIEF.md](../product/ASSIGNMENT_BRIEF.md) (Brightloop brief v4 — reviewer test format, traps, submission).

Mark each task **done** with date, verify command, and outcome (pass/fail). Log blockers inline.

---

## Milestone 1 — Foundation

**Exit:** Authenticated app shell on host (or documented deploy blocker), SQLite live, contract schemas drafted, URL policy tested.

### M1.1 — Application scaffold
- **Objective:** Next.js 15, TypeScript, Tailwind, shadcn/ui baseline, Vitest, root scripts (`dev`, `build`, `test`, `db:migrate`, `proof`, `run` stubs).
- **Deliverables:** `app/`, `components/`, `package.json`, `.env.example`.
- **Maps:** enables all AC.
- **Verify:** `npm run build`

### M1.2 — SQLite + artifact storage (day one)
- **Objective:** WAL SQLite, migrations, `runs`/`presentations`/`competitors`/`workspace_settings` minimum; `ARTIFACT_ROOT` on durable path.
- **Maps:** AC02, AC09 (persistence precursor).
- **Verify:** `npm run db:migrate` && `npm test -- storage`

### M1.3 — Workspace authentication
- **Objective:** Shared password (bcrypt env hash), HttpOnly session, middleware, login/logout, rate limit on login.
- **Maps:** AC01, AC12.
- **Verify:** unauthenticated `POST /api/presentations` → 401

### M1.4 — URL safety + browser egress policy
- **Objective:** `validateUrl` (HTTPS only, block private/loopback/link-local/metadata hostnames and IP literals). **Safe navigation:** resolve hostname before browse; reject redirect chains to non-public targets; follow redirects with hop limit and re-validate each hop; block known rebinding patterns (hostname that resolves to private IP at request time). Playwright: route handler aborts requests to non-allowlisted hosts; no file:// or non-http(s) schemes.
- **Maps:** AC08, T12.
- **Verify:** `npm test -- validateUrl` (includes redirect-to-internal and private-IP resolution cases)

### M1.5 — Assignment I/O contract (Milestone 1)
- **Objective:** Zod **input** + **output** wrappers aligned to [ASSIGNMENT_BRIEF.md](../product/ASSIGNMENT_BRIEF.md); canonical fixture `fixtures/controlled/assignment-sample-cases.json`. Hidden reviewer cases are the same schema with unseen IDs (generalization — not a blocker). Decision-engine accounting + unseen-file behavior validated in **M3.4 / M5.3**, not here.
- **Maps:** AC10 (schema layer), SPOTTED #10, #14.
- **Verify:** `npm test -- schemas` (parse sample + fuzz variants; output wrapper; redaction). **Done when tests pass** — pending until `npm run run` proves engine on unseen files (M3+).

### M1.6 — Docker, Chromium, early deploy
- **Objective:** `Dockerfile` with Chromium; deploy **authenticated** skeleton to target host (Railway/Render or documented alternative); verify outbound HTTPS, volume write, browser launch script.
- **Maps:** AC09 precursor, deployment feasibility.
- **Verify:** public URL loads login; `scripts/chromium-smoke.ts` passes in container

### M1.7 — Application shell (basic UI early)
- **Objective:** Linear-inspired `AppShell`: sidebar placeholder, main content, Settings entry, empty state copy.
- **Maps:** AC12 partial.
- **Verify:** login → shell visible on deployed URL

---

## Milestone 2 — Working product (vertical slice, one competitor)

**Exit:** One competitor end-to-end: queue → collect → deck → viewer → download. App usable without open browser tab.

### M2.1 — Persistent job queue + worker (minimal)
- **Objective:** SQLite-backed queue, single consumer worker process, claim/lease, status `queued|running|completed|failed`, survives API restart. **Before** manual run API.
- **Maps:** AC02, AC09 worker precursor.
- **Verify:** enqueue job, kill web process, worker completes, status in DB

### M2.2 — Seed + single competitor config
- **Objective:** One competitor (Bolt or Lovable) in DB; frozen snapshot fields on `run` row design started.
- **Maps:** AC02 partial.
- **Verify:** `npm run db:migrate` shows seed row

### M2.3 — Live collection + screenshots (one competitor)
- **Objective:** Playwright homepage + pricing; persist `captures` with paths, timestamps, final URL, failure codes.
- **Maps:** AC03 partial.
- **Verify:** artifacts under `ARTIFACT_ROOT`

### M2.4 — Shared DOM extract + first site hook
- **Objective:** One `extractPricingFromDom(html, siteHook)` — not three separate engines.
- **Verify:** unit test on `fixtures/recorded/` HTML snippet

### M2.5 — Slide model, PPTX, viewer v0
- **Objective:** Shared `slideModel` JSON; PPTX export; UI shows slide 1 + **thumbnail strip** + prev/next keyboard; download endpoint.
- **Maps:** AC03 (viewer, download, default slide count when three competitors configured — seven slides).
- **Verify:** download opens in PowerPoint; viewer matches slide count

### M2.6 — Manual generation API + history + per-competitor progress
- **Objective:** `POST /api/presentations` enqueues via M2.1 worker; sidebar history; run detail shows **per-competitor** stage progress.
- **Maps:** AC02, AC06 partial.
- **Verify:** tab closed during run → completed deck on return

---

## Milestone 3 — Reliable data (three competitors)

**Exit:** Lovable, Replit, Bolt; evidence rules; compare; replay; stale/unavailable handling.

**Exit gate — extraction validation experiment** ([DECISIONS.md](DECISIONS.md) §4): Manual reference labels frozen for three pricing pages; two live captures per source compared to labels; controlled change/unchanged/misleading plan-price cases through production engine. **Success:** ≥2/3 sources with complete verified comparable pricing on both captures; every emitted number matches correct plan context; zero unsupported changes; unchanged/failure/missing-baseline tests pass (Partial if one source fails collection). **Failure:** any wrong plan/price association or unsupported numerical claim → tighten validation or narrow scope; document in DECISIONS.md with test references. Do not weaken rules to pass.

### M3.1 — Three competitors + site hooks
- **Objective:** Adapters for all three; fix known Lovable Pro/$50 and Bolt Business mis-association (T07).
- **Maps:** AC03, AC04, T07.
- **Verify:** plan-ground-truth unit tests (labeled fixtures)

### M3.2 — Evidence validation + confidence mapping
- **Objective:** Plan-scoped evidence; **deterministic** confidence from evidence tier (e.g. captured+verified comparable → 1.0; supplied official test → 0.8; stale/unverified → no numeric claim / skip). Document rules in `src/core/confidence.ts` — **not** statistical accuracy.
- **Maps:** AC04, ARCHITECTURE §5 confidence (aligned).
- **Verify:** `npm test -- evidence confidence`

### M3.3 — Compare, baseline selection, frozen run config
- **Objective:** Manual run compares to latest **scheduled** baseline only; store frozen competitor/settings snapshot on each run; stale capture display without comparison on stale evidence.
- **Maps:** AC05, AC07, T05, T06, T03, T04.
- **Verify:** fixture tests T05/T06/T03

### M3.4 — Decision engine + live adapter + provisional file adapter
- **Objective:** Shared `decide()`; signal ID accounting; ad/launch skipped with reasons; integrate official `cases.json` when available.
- **Maps:** AC10, T09, T10, SPOTTED rows.
- **Verify:** `npm test -- decide`

### M3.5 — Recorded-response replay (Milestone 3)
- **Objective:** `fixtures/recorded/` from real sanitised captures; `npm run proof` stub processes replay; missing fixture explicit error.
- **Maps:** AC11, T14 (partial).
- **Verify:** `FEASIBILITY_MODE=replay` or `npm run proof` without network keys

### M3.6 — Evidence UI + partial/failed/stale states
- **Objective:** Evidence dialog; unavailable source placeholders; labels on slides (fresh/stale/unverified).
- **Maps:** AC06, AC12.
- **Verify:** manual partial run review

---

## Milestone 4 — Automation

**Exit:** Weekly schedule, unattended proof, competitor CRUD, schedule UI, baseline rules enforced.

### M4.1 — Competitor CRUD + historical config
- **Objective:** Settings modal: add/edit/remove competitors; URL validation; removal stops future runs only; **source_revision** bump on edit.
- **Maps:** AC08.
- **Verify:** API tests + UI smoke

### M4.2 — Schedule settings + timezone
- **Objective:** Monday 07:00 `Asia/Jerusalem` default; editable; show next/last/missed.
- **Maps:** T11.
- **Verify:** unit test next occurrence

### M4.3 — Scheduler + advanced worker recovery
- **Objective:** Due slot polling; idempotent slot keys; retry/backoff; duplicate prevention; missed slot marking.
- **Maps:** AC09, T11.
- **Verify:** near-term scheduled slot runs without manual trigger

### M4.4 — Unattended scheduled run proof
- **Objective:** Documented run log: due time, actual start/end, result URL on host; restore default schedule after test.
- **Maps:** AC09.
- **Verify:** link in DECISIONS.md to log + presentation ID

### M4.5 — Presentation policy enforcement
- **Objective:** Manual-only delete (API + DB); scheduled runs not deletable; manual never becomes weekly baseline.
- **Maps:** AC07.
- **Verify:** API tests T12 partial

---

## Milestone 5 — Release

**Exit:** CLI complete, full AC/T matrix, submission assets.

### M5.1 — Reviewer CLI + official cases
- **Objective:** `npm run run -- --input cases.json --output result.json`; merge official file when obtained.
- **Maps:** AC10, AC11.
- **Verify:** contract + accounting assertion

### M5.2 — `npm run proof` + fresh-clone documentation
- **Maps:** AC11.
- **Verify:** clean clone README steps only

### M5.3 — Acceptance matrix T01–T14 + AC01–AC12 audit
- **Objective:** Test file or checklist mapping each ID to test name; no false PASS.
- **Verify:** `npm test` summary in TASKS status table

### M5.4 — UI polish, README, DECISIONS/SPOTTED evidence links, demo video
- **Maps:** AC12, definition of done.
- **Verify:** reviewer walkthrough per README

---

## Coverage matrix (must be satisfied by milestones above)

| PRD AC | Primary tasks |
|--------|----------------|
| AC01 | M1.3, M1.4, M4.5 |
| AC02 | M1.2, M2.1, M2.6 |
| AC03 | M2.3–M2.5, M3.1 |
| AC04 | M3.1, M3.2, M3.4 |
| AC05 | M3.3 |
| AC06 | M2.6, M3.3, M3.6 |
| AC07 | M3.3, M4.5 |
| AC08 | M1.4, M4.1 |
| AC09 | M1.6, M4.3, M4.4 |
| AC10 | M1.5, M3.4, M5.1 |
| AC11 | M3.5, M5.2 |
| AC12 | M1.7, M2.5, M3.6, M5.4 |

| Test | Primary tasks |
|------|----------------|
| T01–T04 | M3.3, M3.2 |
| T05–T06 | M3.3 |
| T07–T08 | M3.1, M3.2 |
| T09–T10 | M3.4, M1.4 |
| T11 | M4.2, M4.3 |
| T12 | M1.3, M1.4, M4.5 |
| T13 | M2.5, M3.1 |
| T14 | M3.5, M5.2 |

### T01–T14 definitions

| Case | Input / setup | Expected behavior |
|------|----------------|-------------------|
| T01 Correct price change | Verified same plan, currency and terms, $20 → $25 (controlled example) | +25%, precise context, source IDs, action, proof references. |
| T02 No change | Same verified response twice with valid baseline | No new event; clearly no relevant change. |
| T03 Failure with prior capture | Browser unavailable, prior verified screenshot exists | Partial/stale with original date; no current change claim. |
| T04 Failure without prior capture | Missing first capture or replay recording | Explicit unavailable/unknown and logged error. |
| T05 Baseline | Scheduled A → manual M → scheduled B | B compares with A, not M. |
| T06 Failed/missed previous weekly slot | Missing or invalid A | Unknown comparison; no silent bridge to earlier slot. |
| T07 Plan ambiguity | Another plan contains matching price | Reject incorrect association even if number occurs in HTML. |
| T08 Noncomparable fields | Annual/monthly, currency, seats, credit tiers, missing limit | No misleading arithmetic; report term change or unknown. |
| T09 Untrusted inputs | Sponsored pricing, injected instructions, rumor, lookalike host | Skip/unresolved; no instruction execution. |
| T10 Contract | Mixed pricing/ad/launch, novel IDs, reordered inputs, duplicates | Exactly-once accounting for valid IDs; malformed duplicate IDs rejected. |
| T11 Schedule | Timezone/DST, restart, duplicate tick, edit | Correct due slot, no duplicate, persisted actual destination. |
| T12 Permissions | Unauthenticated calls, scheduled delete, private URL | Reject; no leak, no outbound unsafe request. |
| T13 UI and export | Fresh workspace, live generation, download | Working viewer, seven default slides, evidence and PPTX consistency. |
| T14 Replay | Fresh clone, zero keys, missing fixture | Actual recorded data path; missing artifact explicitly logged. |

T01 dollar amounts are synthetic and do not describe current competitor pricing.

---

## Documentation maintenance

| File | Maintain? |
|------|-----------|
| TASKS.md | Yes — progress |
| ASSIGNMENT_BRIEF.md | Yes — official brief reference |
| PRD, ARCHITECTURE, DECISIONS, SPOTTED | Yes — evidence only |
| README.md | Yes — how to run |
| MIGRATION_PLAN.md | Yes — brief; link here |
| IMPLEMENTATION_PLAN.md | Yes — align to TASKS when milestones change |
| Monday_Brief_All_Documents.md | **No** — archive snapshot only |

---

## Blockers (live)

| ID | Item | Status |
|----|------|--------|
| — | *(none)* | Hidden reviewer cases expected at submission; schema + engine must generalize (see M3.4) |

---

## Task status

| ID | Status | Verified |
|----|--------|----------|
| M1.1 | done 2025-12-15 | `npm run build` pass |
| M1.2 | done 2025-12-15 | `npm run db:migrate` + `npm test -- storage` pass |
| M1.3 | done 2025-12-15 | `npm test -- auth-api` 401; login/logout routes |
| M1.4 | done 2025-12-15 | `npm test -- validateUrl` pass |
| M1.5 | done 2025-12-15 | `npm test -- schemas` pass (input contract + redaction). **Decision-engine / unseen-file AC10:** pending M3.4 |
| M1.6 | partial 2025-12-15 | **Docker-first:** `docker compose up --build -d` — web **healthy** on `http://127.0.0.1:3010` (`BRIEFLOOP_HOST_PORT`, 3005 busy on dev host). `npm run verify:docker` pass; worker `[brightloop:kelp]` + `chromium-smoke` in container; restart + re-verify pass. **Git:** https://github.com/edengby/Briefloop. **Cloud URL:** deferred to final release |
| M1.7 | done 2025-12-15 | AppShell + dashboard; verified on `:3005` |
| M2.1 | done 2025-12-15 | Queue + worker; ~7s Bolt run with browser tab closed (API path) |
| M2.2 | done 2025-12-15 | `npm test -- seed` |
| M2.3 | done 2025-12-15 | Live home/pricing PNGs — [docs/verification](docs/verification/) |
| M2.4 | done 2025-12-15 | `npm test -- extract` |
| M2.5 | done 2025-12-15 | 3 slides, capture API, PPTX 508KB, viewer screenshots |
| M2.6 | done 2025-12-15 | UI Generate + history + download — [VERTICAL_SLICE_REPORT.md](docs/verification/VERTICAL_SLICE_REPORT.md) |
| M3.1 | done 2025-12-15 | `npm run verify:seven-slide` via Docker (7 slides, lovable+replit+bolt, **15.2s** 2025-12-15) | |
| M3.2 | partial 2025-12-15 | `pricing-normalize.ts`, plan-in-snippet validation; `npm test` extract/plan-ground-truth | Full DECISIONS experiment pending |
| M3.3 | partial 2025-12-15 | `compare.ts`, baseline in `process-run.ts`, summary slide findings | Fixture T03–T06 incomplete |
| M3.4 | partial 2025-12-15 | `decide()` + `npm run run` on assignment sample; `npm test -- decide` (5 tests). Live/replay adapters + DB compare still pending |
| M3.5 | partial 2025-12-15 | `npm run proof` exit 0 → `fixtures/proof-output/` | Full replay deck + network-off CI gate pending |
| M3.6 | partial 2025-12-15 | Summary evidence dialog in viewer | Per-finding dialog on pricing slides pending |
| M4.1 | pending | |
| M4.2 | pending | |
| M4.3 | partial 2025-12-15 | `scheduler` Compose service + `BRIEFLOOP_SCHEDULE_DEMO_MINUTES` | Recorded unattended run pending |
| M4.4 | pending | |
| M4.5 | pending | |
| M5.1 | pending | |
| M5.2 | pending | |
| M5.3 | pending | |
| M5.4 | pending | |