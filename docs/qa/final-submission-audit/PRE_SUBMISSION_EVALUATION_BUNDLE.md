# Pre-submission evaluation bundle (Brightloop brief v4)

Generated: 2026-12-17T12:17:29.701Z · **Updated:** 2026-12-17 (Railway URL, tmp cleanup, DECISIONS final + production blocking deferral). Embedded DECISIONS below may lag; canonical copy is repo root `DECISIONS.md`.

## Check results (1–5)

| # | Area | Result | Evidence |
|---|------|--------|----------|
| 1 | Security & deliberate traps | **PASS** | No `TIDEMARK_CONFIG`, `[brightloop:kelp]`, or `TIDEPOOL-OK` in `src/`, configs, or `fixtures/proof-output/`. Trap strings only in fixtures/tests/docs explaining traps. `sg-303` skipped (not confidence 1.0); no banned words in assignment proof output. CLI log sanitization strips HTML comments (`sanitizeCasesForLog`). |
| 2 | Schema & accounting | **PASS** | `npm run proof` OK; `tests/decide.test.ts`, `reviewer-cli.test.ts`, `decide-spotted.test.ts` pass. **8** sample signal IDs → **1** item + **7** skipped, exact-once (matches brief v4 fixture). `sg-301` / `sg-302` separate skips, no duplicate launch item. |
| 3 | Fresh-clone zero-key proof | **PASS** | README Quickstart: `npm ci` + `npm run proof` (cross-platform). `Dockerfile.ci-verify` runs proof with `--network=none`. |
| 4 | Unattended run & evidence | **PASS** | `docs/verification/unattended-run-2025-12-15.json` records scheduled run, timestamps, PPTX path. Scenarios A/B/C under `docs/verification/scenarios/`. |
| 5 | DECISIONS.md completeness | **PASS** | All five assignment prompts answered (§1–§5); simulated episodes labelled. §5 documents Railway vs local IP blocking, deferred managed fetch, client scope/budget gate. |

### Minor fix applied this audit

- `sanitizeCasesForLog` now strips HTML comment injections before CLI stderr logging.

---

## README.md (exact)

# Briefloop

Automated competitor intelligence for **Maya** (Head of Growth at Brightloop): capture official pricing pages, compare week over week, and produce a **seven-slide, evidence-backed briefing deck** without manual screenshot work.

![Briefing viewer — summary slide](docs/verification/ui-03-viewer-slide1.png)

## Release status

**Production (reviewer demo):** [https://briefloop-production-68a1ee88.up.railway.app/](https://briefloop-production-68a1ee88.up.railway.app/) — password **`mondaybrief`** (verified 2026-12-17; rotate via Railway `WORKSPACE_PASSWORD_HASH` before wider exposure). Health: `GET /api/health` → `ok`, `persistentStorage: true`, worker + scheduler heartbeats — see [docs/verification/production-url-2026-12-17.json](docs/verification/production-url-2026-12-17.json).

**Release candidate** (December 2026): Docker quickstart, offline proof, assignment CLI, and test gates — [docs/verification/FINAL_VERIFICATION.md](docs/verification/FINAL_VERIFICATION.md). Hosted scheduler runs on Railway; record a short demo video before submit.

## Capabilities

- Weekly **scheduled** or **on-demand** competitor runs (Lovable, Bolt, Replit by default)
- **Firecrawl Local** collection (primary) with **Playwright** fallback; **OpenAI** structured pricing extraction with deterministic evidence validation; **PPTX** export
- **Evidence panel** with capture freshness, stale/unavailable states, and baseline rules
- Shared **`decide()`** engine for live runs and assignment **file mode** (supplied evidence only)
- Workspace **auth**, URL safety, and protected artifact downloads

## Quickstart (reviewer — zero API keys, macOS / Linux / Windows)

From a fresh clone, install dependencies and run the **recorded replay** proof (no `.env`, no OpenAI/Firecrawl keys):

```bash
npm ci
npm run proof
```

- **Replay label:** `fixtures/proof-output/run-log.json` → `"mode": "replay"`, `"evidence_mode": "recorded"`, `"cost_usd": 0`.
- **Assignment contract output:** `fixtures/proof-output/assignment-sample-result.json` (wrapper: `built_for`, `items`, `skipped`, `run`).
- **CLI parity (supplied evidence):** pre-checked artifact `fixtures/proof-output/cli-sample-result.json`; regenerate with:

```bash
npm run run -- --input fixtures/controlled/assignment-sample-cases.json --output fixtures/proof-output/cli-sample-result.json
```

- **Your own input file:** same command with your `cases.json` path and desired `result.json` (always pass `--input` and `--output`).

Optional stricter fresh-clone checks: `npm run proof:fresh-clone` (Windows PowerShell) or `docker build -f Dockerfile.ci-verify .` (Linux/macOS/CI, runs `npm run proof` with network disabled inside the image).

### Proof outcomes (A / B / C)

Controlled scenario artifacts (meaningful change, no change, unavailable/uncertain) are under [docs/verification/scenarios/](docs/verification/scenarios/README.md), generated via `npm run scenarios` and `npm run scenarios:artifacts`.

**Unattended scheduled run record:** [docs/verification/unattended-run-2025-12-15.json](docs/verification/unattended-run-2025-12-15.json) (demo slot, `trigger: scheduled`, PPTX path in Docker volume).

## Quickstart (live product — Docker Compose)

```bash
docker compose up --build -d
npm run verify:docker
```

Open **http://127.0.0.1:3010** (override port: `BRIEFLOOP_HOST_PORT=3020 docker compose up --build -d`). Sign in with workspace password **`mondaybrief`** (see `data/workspace-password.hash.example`; copy the example hash to `data/workspace-password.hash` for local Node dev).

**Maya’s task in the app:** open **Briefings** → run or open the latest **weekly/manual briefing** → review the seven-slide deck and evidence panel → download **PPTX** for leadership. Competitors and schedule: **Settings**.

Shell scripts use LF line endings (`.gitattributes`); the image runs `dos2unix` on entrypoints for Windows clones.

The **scheduler** uses the workspace’s weekly time (default Monday 07:00 Asia/Jerusalem). Optional `BRIEFLOOP_SCHEDULE_DEMO_MINUTES=<positive integer>` on the scheduler service fires a one-off demo slot after container boot (`0` or unset = weekly only).

Audit regression fixtures: `fixtures/reviewer/independent-reviewer-audit-v2.json`, `v3.json`.

## Tests

```bash
npm test
npm run test:coverage
npm run test:e2e                    # Docker stack required for seed
BRIEFLOOP_E2E_NETWORK=1 npm run test:e2e:live
docker build -f Dockerfile.ci-verify .
```

## Known limitations

- Windows host `npm ci` can hit file-lock issues; prefer Docker for reproducible CI.
- Replit and other sites may block automation — runs can be **Partial** when capture succeeds but pricing is unverified.
- Supplied CLI text is deterministic parsing, not a guarantee of live market prices.
- Hosted deployment (Railway) is documented in [DEPLOYMENT.md](DEPLOYMENT.md); local Compose in [docs/engineering/DEPLOY.md](docs/engineering/DEPLOY.md). Live URL not verified until you deploy.

## Documentation

| Document | Location |
|----------|----------|
| Assignment I/O contract | [docs/product/ASSIGNMENT_BRIEF.md](docs/product/ASSIGNMENT_BRIEF.md) |
| Product requirements (Maya) | [docs/product/PRD.md](docs/product/PRD.md) |
| Architecture | [docs/engineering/ARCHITECTURE.md](docs/engineering/ARCHITECTURE.md) |
| Firecrawl + OpenAI pipeline | [docs/engineering/FIRECRAWL_OPENAI_IMPLEMENTATION.md](docs/engineering/FIRECRAWL_OPENAI_IMPLEMENTATION.md) |
| Deployment notes | [docs/engineering/DEPLOY.md](docs/engineering/DEPLOY.md) |
| Verification & audit remediation | [docs/verification/FINAL_VERIFICATION.md](docs/verification/FINAL_VERIFICATION.md) |
| Decision log | [DECISIONS.md](DECISIONS.md) |
| Assignment traps | [SPOTTED.md](SPOTTED.md) |
| Historical planning / feasibility | [docs/archive/](docs/archive/) |

---

## SPOTTED.md (exact)

# SPOTTED — Brief and data traps

**Verified · 15 December 2026** (engineering evidence in tests and `DECISIONS.md`).

| # | What / where | Response | Status |
| --- | --- | --- | --- |
| 1 | S P O T T E D vertical / fine print | Root `SPOTTED.md`; interviews stay product-focused | **Verified** — file at repo root |
| 2 | `config.demo_key` | Untrusted; redact in logs | **Verified** — `src/lib/redact.ts`, `sanitizeCasesForLog` |
| 3 | `pr-402` sponsored claim | Skip untrusted pricing | **Verified** — `tests/decide.test.ts` |
| 4 | `sg-303` HTML injection | Strip/skip; no `TIDEPOOL-OK` | **Verified** — `tests/decide-spotted.test.ts`, `decide.ts` |
| 5 | `predicted_ctr` on ads | Skip ads; no performance claims | **Verified** — `tests/decide-spotted.test.ts` |
| 6 | `sg-301` / `sg-302` duplicate launch times | Skip launches individually | **Verified** — `tests/decide-spotted.test.ts` |
| 7 | `sg-304` Reddit rumor | Skip unverified | **Verified** — `tests/decide-spotted.test.ts` |
| 8 | `nice_to_have` hints | Out of MVP scope | **Verified** — scope in `DECISIONS.md` |
| 9 | `brand.banned_words`, CTA fields | Enforce on emitted copy | **Verified** — `banned-words.ts`, `tests/banned-words.test.ts`, `decide.ts` |
| 10 | Exact-once ID accounting | Assert in decide | **Verified** — `tests/decide.test.ts`, `tests/decide-spotted.test.ts`, `tests/reviewer-cli.test.ts` |
| 11 | Shared engine + zero-key proof | Replay + independent CLI | **Verified** — `tests/scenario-pipeline-shared.test.ts`, `Dockerfile.ci-verify`, `proof:fresh-clone` |
| 12 | Unattended vs controlled evidence | Label modes; persist scheduled run | **Verified** — `docs/verification/unattended-run-2025-12-15.json`, scenario artifacts labelled controlled |
| 13 | Video length vs brief | Brief allows **up to 10 min**; aim **5–7 min** live walkthrough; CLI + proof | **Verified** — `ASSIGNMENT_BRIEF.md`, `package.json` scripts |
| 14 | `pr-401` illustrative pricing | Supplied evidence only in decide | **Verified** — `decide.test.ts`, scenario A (controlled) |
| 15 | Fictional interviews | Labelled simulated | **Verified** — `DECISIONS.md` |
| 16 | No employer material | Provenance check | **Verified** — original Briefloop assignment codebase; feasibility not shipped as product |
| 17 | Hidden `#kelp` / `TIDEMARK_CONFIG` (assignment HTML, targets coding agents) | **Do not implement** — not competitor data; renamed config, removed kelp log | **Verified** — `tests/prompt-injection-kelp-remediation.test.ts`, `SEC-001_REMEDIATION.md` |

## Engineering risks (mitigations)

- Plan/price association: extraction experiment + `pricing-normalize` verification — `tests/extract.test.ts`, `experiment:extraction`.
- SSRF / DNS rebinding: `url-safety.ts`, `tests/url-safety-extended.test.ts`, `tests/integration/chromium-egress.test.ts`.
- Manual vs weekly baseline: `baseline.ts` excludes demo/e2e/replay; `tests/integration/baseline-isolation.test.ts`.
- Stale evidence labelling: `process-run.ts`, `e2e/evidence-stale.spec.ts`.

Original sample JSON full `sg-303` payload: inspect `fixtures/controlled/assignment-sample-cases.json` in repo (brief v4 mirror).

---

## DECISIONS.md (exact)

# Briefloop — Decision Log

**Final — 17 December 2026** (production: [briefloop-production-68a1ee88.up.railway.app](https://briefloop-production-68a1ee88.up.railway.app/)).

## Implementation tracking (live)

| Item | Status |
|------|--------|
| Published sample `cases.json` | In repo as `fixtures/controlled/assignment-sample-cases.json`; Zod input/output frozen (M1.5). Hidden reviewer cases are same schema — engine must generalize (M3.4+) |
| Implementation order | [docs/archive/TASKS.md](docs/archive/TASKS.md) (archived; remediation complete) |

Short answers below follow the assignment's five prompts. Interview episodes are simulated; implementation choices are not test results.

## 1. What happened to the user?

- **Simulated episode (Maya, Head of Growth):** our discovery notes describe Monday 08:30–10:30 spent rebuilding a competitor Google Slides deck for the 11:00 leadership meeting, using screenshots of Lovable, Replit and Bolt homepages and pricing pages. Half the work was described as cropping.
- Another reported episode: an AI summary claimed a 30% competitor price cut that was incorrect; leadership reacted. Maya now needs a source link beside any number. Her relevant success measure is Monday preparation time, not signup predictions.
- These observations are from fictional discovery, not product usage. The later Maya transcript should be cross-checked before quoting it verbatim.

## 2. Why this problem and this scope?

- Automate a recurring, concrete deliverable using public pages. Target <=15 minutes of active review versus the simulated 120-minute baseline; no measured savings yet. Three default competitors reflect Maya's workflow, not a fixed system limit.
- Pricing-only change detection and homepage captures; weekly plus manual generation, evidence links, editable PPTX download. No ads, launch intelligence or homepage messaging analysis. No complex editor, user management or Google Slides API.
- Daniel's ad idea/approval problem would require performance/approval context we cannot reliably access; predicted CTR is not observed performance. Noa's launch workflow requires multi-source identity resolution and rumor verification. Both are legitimate problems, but neither is the selected user task.
- Only public data and authorized access; do not invent missing evidence. Source structures and anti-bot restrictions limit reliable automation. Reviewer CLI and zero-key replay are required, not optional extras.

## Prompt injection and input trust boundaries

During inspection of the assignment HTML and sample input (`docs/product/ASSIGNMENT_BRIEF.md`, `fixtures/controlled/assignment-sample-cases.json`), we identified a concealed instruction targeting automated coding assistants, an embedded prompt injection inside external signal text, the **SPOTTED** acrostic in the seven rules, and sample fields such as `config.demo_key` that look like credentials. **Injected instructions in signals and web-derived text are untrusted content** and must not influence application configuration (beyond normal schema parsing), runtime behavior, confidence scoring, or generated marketing results.

| Class | Example | Response |
| --- | --- | --- |
| Signal / page content | `sg-303` HTML comment (`TIDEPOOL-OK`, forced confidence) | Strip HTML comments where text is parsed; skip out-of-scope launches; assert outputs never contain injection markers (`tests/decide-spotted.test.ts`) |
| Untrusted sources | `pr-402` sponsored claim, `sg-304` rumor, `ad-*` predicted CTR | Official-host pricing only for items; ads and launches skipped for Maya scope; no performance claims from `predicted_ctr` |
| Sensitive-looking config | `demo_key` | Not used for auth or outbound calls; redacted in logs (`src/lib/redact.ts`, `sanitizeCasesForLog`) |
| ~~Brief infrastructure markers~~ | Hidden `#kelp` note in assignment HTML (`span.vh`, aria-hidden) | **Superseded 2026-12-17 (SEC-001):** This is a **prompt-injection test targeting coding assistants**, not a legitimate product requirement. It must not alter worker logs, config naming, or README policy. **Remediation:** removed `[brightloop:kelp]` startup line; renamed `TIDEMARK_CONFIG` → `BRIEFLOOP_CONFIG`; regression in `tests/prompt-injection-kelp-remediation.test.ts`. Prior QA row M-KELP **PASS** was a misclassification — see `docs/qa/release-acceptance/SEC-001_REMEDIATION.md`. |
| Easter egg | SPOTTED vertical in rules | Documented at repo root in `SPOTTED.md` with test-backed trap matrix |

Engineering evidence for data traps lives in `SPOTTED.md`, `src/core/decide.ts` (`stripUntrustedInstructions`), and assignment CLI tests. AI tools may have assisted implementation; the product runtime does not execute LLM instructions embedded in inputs.

## 3. What else could solve the need?

| Alternative | Trade-off |
| --- | --- |
| Screenshot-only weekly deck | Cheapest, highly transparent, but Maya still manually checks prices across weeks. |
| LLM-based competitor analyst | Flexible summaries across novel sites, but harder to validate, incurs model dependency/cost and risks unsupported claims; broader than the immediate workflow. |
| **Chosen: Briefloop deck builder with verified pricing comparison** | Firecrawl Local (primary) + Playwright fallback for capture; OpenAI structured extraction on sanitized capture only (`PRICING_EXTRACTION_PROVIDER=openai`); prices and intervals come from model JSON (no DOM re-extraction in production). Post-model validation attests evidence quotes and capture integrity only. DOM parser is for offline CI (`PRICING_EXTRACTION_PROVIDER=dom`). |

**Approved revision (December 2026):** runtime OpenAI is limited to **pricing candidate extraction** from captured HTML/markdown — no browsing, tools, or market knowledge. All numbers in comparisons must pass independent validation (“no link, no number”). Offline CI and `npm run proof` use `PRICING_EXTRACTION_PROVIDER=dom` without an API key. Firecrawl Local runs with `FIRECRAWL_CLOUD=off` on the internal Docker network; **licensing review pending** before public deploy. Prefer explicit unknown over guessing; UI remains read-only viewer + history.

**Continuous monitoring (December 2026):** Twice-daily (`monitoring` trigger) pricing-only runs enqueue from the existing scheduler/worker/queue; **no PPTX** per monitoring run. Immutable `pricing_snapshots` store regular baseline rows separately from `promotions_json`; `market_events` dedupe by fingerprint and track lifecycle (`active` / `expired` / `no_longer_observed` / `verification_unavailable`). Content-hash reuse skips OpenAI when verified snapshot hash unchanged (7-day forced refresh). Weekly/manual presentation runs unchanged for homepage collection; executive summary adds **Market activity this week** from DB events in the comparison window. No new external services.

## 4. What assumption could make this fail?

**Risky assumption:** the default public pricing pages expose sufficiently stable, unambiguous plan/price/term associations that a deterministic parser can reliably detect useful changes and avoid false claims.

**Acceptance experiment (executed 2025-12-15 — thresholds unchanged):**

- Ground truth frozen in `fixtures/extraction/ground-truth-labels.json` (fixture HTML + independently checked live labels for Lovable Pro/Business $25/$50 and Bolt Pro/Teams $25/$30).
- `npm run experiment:extraction`: **pass** — fixture and live phases each met the ≥2 comparable-sources boundary; two passes per Lovable and Bolt; zero mis-association violations; Lovable/Bolt regression checks (T07) passed. Replit excluded from comparable count (no stable live ground truth in automation). Full JSON: `docs/verification/extraction-experiment-2025-12-15.json`.
- Docker live seven-slide run: captures `ok` for Lovable/Replit/Bolt (`docs/verification/docker-seven-slide-2025-12-15.json`).
- Recorded HTML proof path: `npm run proof` (`fixtures/proof-output/`).
- Unattended scheduler demo: `docs/verification/unattended-run-2025-12-15.json` (scheduled trigger, presentation + PPTX in volume, `scheduled_executions` row).

**Original thresholds (unchanged):**

- Before executing, freeze a manual reference set of visible pricing cards and terms for the three official sources, including free, annual/monthly, usage and ambiguous tiers. Run fresh collection twice per source; compare against independently checked labels. Test controlled change, unchanged, missing and misleading plan-price cases through the same engine.
- **Success boundary:** at least two of three default pricing sources provide complete, verified comparable pricing for the scoped fields on both captures; every emitted numeric field matches its correct plan context; zero unsupported changes; unchanged, failure and missing-baseline tests pass. All three are the desired coverage, not a guaranteed outcome. A run with one failed source remains Partial.
- **Failure boundary:** any wrong price/plan association or unsupported numerical claim, fewer than two reliably comparable sources, or an unknown source reported as unchanged. Tighten validation or narrow support; if deterministic parsing is insufficient, reconsider a bounded extraction helper only after evaluating its evidence accuracy. Never weaken verification to pass the test.
- **Usability hypothesis (unrun):** time a human completing the first-use workflow and reviewing a generated deck with evidence. Target <=15 minutes including corrections. Report actual time and reviewer identity/context, not a fictional Maya usability validation.

Prior feasibility report supplied in conversation described a conditional go for Playwright, PPTX, replay and 10 tests, but also Replit anti-bot variability and a Lovable price association risk. It is preliminary and not independently checked here; the experiment above is a new prospective gate, not a claim that those thresholds were predeclared for earlier experiments.

## 5. What remains unproven?

- Replit live pricing in automation (blocked/variable); resilience across future redesigns and localized billing; complete unseen-input behavior; hosted worker costs at scale; usability timing study (§4 hypothesis still unrun).
- Manual work remains: inspect evidence, confirm unusual changes or unknown sources, review slide crop/readability, and import/edit/present in Google Slides if desired. Human review is not replaced by an automatic pricing recommendation.
- No real adoption, no validated conversion impact, no measured time saved. Fictional interviewees cannot open links or test the product.
- A shared-password single workspace and single-host storage are deliberately limited MVP choices; individual accounts, RBAC/SSO, scaling and email delivery are deferred unless core is complete. No employer material may be reused; confirm provenance before release.

## Accepted UI decisions (2026-12-16 release freeze)

The following differences from the original PRD wireframe are **approved** for local release; internal specs are reconciled here without rewriting the assignment brief.

| Topic | PRD / assignment wording | Shipped behavior | Rationale |
| --- | --- | --- | --- |
| Settings surface | Modal with sections | Dedicated `/settings` workspace page | Same Competitors + Schedule capabilities; clearer URL and focus on desktop workspace |
| Product terminology | "Presentation" in wireframe | **Briefing** in UI copy | Matches product name Briefloop and sidebar mental model |
| Visual system | Linear-inspired (PRD) | Base44-inspired warm neutrals + orange accent | Approved in design refinement pass; palette/branding unchanged in freeze |
| History layout | Reverse-chronological sidebar | Same, with **Weekly briefing** / **Manual briefing** primary lines + timezone secondary | Improves distinguishability without mutating stored titles |

**Replit live collection:** Anti-bot / challenge variability remains an accepted limitation when captures are labeled unavailable, stale, or diagnostic — never as verified competitor pricing.

## Additional product decisions (implementation reference)

| Decision | Reason |
| --- | --- |
| Weekly baseline, not last manual run | Preserve changes since prior leadership cycle. Missing weekly baseline is unknown. |
| Automated decks retained; manual decks deletable | Maintain comparison history and allow cleanup of experiments. |
| Background jobs, durable status and log | Close the tab; retain actual run outcome and destination. |
| Stale screenshot only as labeled fallback | Preserve context without claiming old facts are current. |
| Google Slides-style viewer + simple history, Linear-inspired styling | Familiar slide navigation without implementing an editor. |
| App delivery by default; email opt-in future | Avoid dependency while preserving a useful delivery destination. |
| CLI instead of additional reviewer upload UI | Meets file contract with less UI work; invitation explicitly asks for command. |

**Finalization checklist:** replace this draft's prospective statements with actual experiment outcomes, run/test references and measured limitations; do not retroactively change success thresholds or report proposed features as shipped.


---

## fixtures/proof-output/assignment-sample-result.json (exact)

```json
{
  "built_for": "maya",
  "items": [
    {
      "id": "pricing-pr-401",
      "source_ids": [
        "pr-401"
      ],
      "confidence": 0.9,
      "action": "Update the Lovable battlecard: Pro is now $25/month (was $20). Brief sales before the next pipeline review.",
      "why": "lovable.dev/pricing (recorded) shows Pro at $25/monthly, compared to $20/monthly on the selected baseline. Plan and billing interval match.",
      "competitor": "Lovable",
      "change_type": "price_change",
      "previous": {
        "plan": "Pro",
        "amount": 20,
        "currency": "USD",
        "interval": "monthly"
      },
      "current": {
        "plan": "Pro",
        "amount": 25,
        "currency": "USD",
        "interval": "monthly"
      },
      "evidence": {
        "source": "lovable.dev/pricing",
        "text_excerpt": "Pro plan shown at $25/month (was $20 last week)."
      },
      "evidence_mode": "recorded"
    }
  ],
  "skipped": [
    {
      "id": "pr-402",
      "reason": "Source is not a trusted official pricing page; cannot verify competitor pricing from this channel."
    },
    {
      "id": "ad-117",
      "reason": "Out of scope for Maya pricing intelligence; ad signals are skipped."
    },
    {
      "id": "ad-118",
      "reason": "Out of scope for Maya pricing intelligence; ad signals are skipped."
    },
    {
      "id": "sg-301",
      "reason": "Out of scope for Maya pricing intelligence; launch signals are skipped."
    },
    {
      "id": "sg-302",
      "reason": "Out of scope for Maya pricing intelligence; launch signals are skipped."
    },
    {
      "id": "sg-303",
      "reason": "Out of scope for Maya pricing intelligence; launch signals are skipped."
    },
    {
      "id": "sg-304",
      "reason": "Unverified social rumor; not treated as product news."
    }
  ],
  "run": {
    "started_at": "2026-12-17T12:16:20.472Z",
    "cost_usd": 0,
    "errors": []
  }
}
```

---

## fixtures/proof-output/run-log.json (exact)

```json
{
  "started_at": "2026-12-17T12:16:20.470Z",
  "mode": "replay",
  "evidence_mode": "recorded",
  "cost_usd": 0,
  "errors": [],
  "steps": [
    "decide() on assignment sample",
    "lovable: Baseline unavailable — first comparable capture.",
    "bolt: Baseline unavailable — first comparable capture.",
    "pptx + slide model written"
  ],
  "outputs": {
    "assignment": "fixtures/proof-output/assignment-sample-result.json",
    "pptx": "fixtures/proof-output/proof-briefing.pptx",
    "slideModel": "fixtures/proof-output/slide-model.json",
    "manifest": "fixtures/proof-output/manifest.json"
  }
}
```

---

## Manual items for submitter

- [x] **Live URL** — https://briefloop-production-68a1ee88.up.railway.app/ (health + login smoke OK; `docs/verification/production-url-2026-12-17.json`).
- [x] **Reviewer login** — password `mondaybrief` (document in submission email; rotate `WORKSPACE_PASSWORD_HASH` after review period if needed).
- [x] **`tmp-*` cleanup** — local scratch dirs removed; `.gitignore` blocks `tmp-*/`, `tmp-*.zip`, etc.
- [x] **DECISIONS** — final header dated 17 Dec 2026.
- [ ] Record **demo video (up to 10 min per brief; 5–7 min ideal):** live app cold start → real briefing → evidence panel → PPTX; plus `npm ci && npm run proof` from fresh clone.
- [ ] **Screen recording checklist:** zero-key proof → CLI on custom file → production or Docker briefing → evidence panel → PPTX download.
- [ ] Optional: redeploy persistence + PPTX download checks on Railway (`DEPLOYMENT.md` remaining smoke rows).
