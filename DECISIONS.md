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

### Production hosting vs local capture (accepted for submit; fix deferred)

**Observation (December 2026):** competitor page collection is **more reliable on local Docker / dev** than on **[Railway production](https://briefloop-production-68a1ee88.up.railway.app/)**. Hosted workers share **datacenter egress IPs** that competitor sites (and bot/challenge layers) block or challenge more often than a home/office IP running Compose locally. On production we therefore see more **Partial** briefings, security-challenge homepages, and flaky pricing captures even when the same pipeline succeeds locally.

**Submission scope:** we are **not** investing more time before handoff to chase perfect production capture rates. The assignment deliverables still stand: shared `decide()` engine, reviewer CLI, zero-key replay, scheduled/unattended runs, evidence labelling (including unavailable/stale), and the live app for Maya’s workflow — with limitations surfaced honestly in the deck and evidence panel.

**Likely fix (post-feedback):** routing fetches through a **third-party capture/scraping service** (e.g. Firecrawl Cloud or similar managed browser/proxy APIs) is straightforward engineering-wise; the real decision is **ongoing cost** vs reliability. Today production uses **Firecrawl Local** on a private Railway service (`FIRECRAWL_CLOUD=off`) to avoid that spend during the build.

**What we want from the client / reviewer first**

1. Confirm the product matches **what was asked for** in the brief (Maya’s Monday deck workflow, evidence-backed pricing deltas, scope boundaries, file-mode CLI) — not 100% capture success on every competitor from every IP.
2. If that scope is accepted, **then** decide whether Brightloop should pay for managed fetch so production matches local reliability — and prioritize which competitors/sources matter most.

Until that decision, production may remain noisier than local; that is a **documented trade-off**, not a hidden failure.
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
| Defer premium fetch on Railway | Local capture works; production IP blocking is worse; third-party fetch is easy but adds recurring cost — implement only after client confirms scope and budget (§5). |

**Finalization:** experiment outcomes and run references above reflect executed gates (extraction, proof replay, unattended scheduler demo, Railway health). Usability timing (§4) remains unrun. Production-vs-local blocking is accepted for submit; managed fetch is explicitly **post-feedback**.
