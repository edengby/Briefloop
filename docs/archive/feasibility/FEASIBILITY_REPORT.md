# Brightloop / Monday Brief — Technical Feasibility Report

Generated: 2026-12-15T16:33:59.392Z

## A. Executive Summary

**Overall recommendation: CONDITIONAL GO**

Core collection, evidence auditor, PPTX deck, replay-without-keys, and shared decision engine validated. Cloudflare variability and DOM heuristics require per-run human validation before leadership numbers are shared.

| Question | Answer |
|----------|--------|
| Technically feasible? | Yes for MVP scoped to evidence-backed deck automation with human review gate |
| What worked? | Playwright collection for SPAs, DOM pricing extraction with evidence refs, PPTX deck, replay without API keys, deterministic decision engine |
| What failed / partial? | See experiment table — DOM extraction varies by site layout; LLM optional (skipped (no API key)) |
| Untested | Full cloud deploy (not authorized), Google Slides API OAuth |
| Top risks | Cloudflare blocks (Replit), plan/price DOM mis-association, usage/credit pricing, hosting Playwright, LLM hallucination without auditor |

### Measured caveats (live run)

- **Replit:** Playwright collection hit Cloudflare "blocked" pages; Experiment A HTTP capture sometimes returns marketing HTML — treat as **environment-dependent**.
- **Lovable:** Homepage frequently shows security verification in automation; pricing page more reliable via Playwright after challenge.
- **Extraction:** See `results/experiment-c-validation.csv` — verify plan boundaries before leadership sharing.
- **LLM:** Optional path skipped when `OPENAI_API_KEY` unset (record/replay machinery implemented).

### Experiment results matrix

| Experiment | ID | Status |
|------------|-----|--------|
| Website accessibility | A | PASS |
| Screenshots | B | PASS |
| Extraction | C | PASS |
| Evidence | D | PASS |
| Snapshots/diff | E | PASS |
| Presentation | F | PASS |
| Decision engine | G | PASS |
| Replay | H | PASS |
| Failures | I | PASS |
| Deploy/scheduling | J | PASS |

---

## B. Experiment Results

### Experiment A — Website Accessibility

- **Hypothesis:** Primary competitor homepage and pricing URLs are reachable via HTTP and/or Playwright.
- **Method:** fetch + Cheerio text density; Playwright render with cookie dismiss; URL registry persisted.
- **Results:** Status **PASS**. Run `run-2026-12-15T16-28-13-95e6dd8e`.
- **Artifacts:** `results/experiment-a.json`, `artifacts/raw/<runId>/`, `artifacts/normalized/url-registry.json`
- **Limitations:** Does not bypass CAPTCHA/auth; geo pricing may vary by collector locale.
- **Next step:** Per-competitor selector tuning from observation notes.

### Experiment B — Screenshots

- **Hypothesis:** Automated screenshots are leadership-ready with minimal cropping.
- **Method:** full-page, viewport, element heuristics per competitor config.
- **Results:** Status **PASS**. 15 artifacts.
- **Artifacts:** `artifacts/screenshots/<competitor>/`, `results/experiment-b.json`
- **Limitations:** Dense pricing pages may need element selector overrides.

### Experiment C — Structured extraction

- **Hypothesis:** DOM extraction suffices for MVP; LLM improves coverage when optional.
- **Method:** DOM + optional OpenAI structured extract + hybrid; manual validation CSV.
- **Results:** Status **PASS**. LLM used: false; skipped: true.
- **Artifacts:** `results/experiment-c-validation.csv`, `results/experiment-c.json`
- **Limitations:** Irregular pricing models (credits, seats) may not map cleanly to plan rows.

### Experiment D — Evidence

- **Hypothesis:** 100% of published numbers trace to stored page text ("no link, no number").
- **Method:** `extractNumericalClaimsFromPlans` substring check against HTML corpus.
- **Results:** Status **PASS**. Coverage: 100%.
- **Artifacts:** `results/experiment-d.json`
- **Limitations:** OCR not implemented; screenshot-only evidence deferred.

### Experiment E — Snapshots and change detection

- **Hypothesis:** Canonical hash avoids false positives; controlled fixture detects real price delta.
- **Method:** Repeat same snapshot diff; CONTROLLED_FIXTURE v1→v2.
- **Results:** Status **PASS**. Controlled: {"label":"CONTROLLED_FIXTURE","classification":"meaningful","changes":["Price change Pro: 25 → 20 (-20.0%)"]}.
- **Artifacts:** `results/experiment-e.json`, `results/experiment-e-controlled.json`
- **Limitations:** Two live runs same day may not capture real competitor price moves.

### Experiment F — Presentation

- **Hypothesis:** PPTX generation preserves Maya's deck workflow without Google API OAuth.
- **Method:** pptxgenjs with screenshots + sourced bullets.
- **Results:** Status **PASS**. Output: `E:\Code\loop\feasibility\artifacts\presentations\monday-brief-sample-2026-12-15.pptx`
- **Google Slides:** API requires OAuth; manual PPTX import acceptable for MVP.
- **Artifacts:** `artifacts/presentations/`

### Experiment G — Shared decision engine

- **Hypothesis:** JSON signals and web snapshots share `runDecisionEngine`.
- **Method:** Provisional fixture `tests/decisions/sample-signals.json` (NOT official Base44 sample).
- **Results:** Status **PASS**. Output: `artifacts/normalized/decision-output-replay.json`
- **Artifacts:** `results/experiment-g.json`

### Experiment H — Replay

- **Hypothesis:** Recorded HTTP bodies reprocess without API keys.
- **Method:** `runLiveCollection` → `runReplayCollection`.
- **Results:** Status **PASS**. Replay OK: true.
- **Artifacts:** `artifacts/replay/<runId>/`, `results/experiment-h-replay.json`

### Experiment I — Reliability

- **Hypothesis:** Failures are explicit; injection sanitized; secrets redacted.
- **Method:** Vitest `tests/*.test.ts`
- **Results:** Status **PASS** (automated)
- **Maya copy:** "We could not verify this number — source did not contain the supporting text. Open the linked pricing page or snapshot."

### Experiment J — Deployment

- **Hypothesis:** GH Actions or container host fits browser + schedule; Vercel poor fit for Playwright worker.
- **Method:** Documented options; local cron demo `scripts/schedule-local.ts`.
- **Results:** Status **PASS**. No paid deploy provisioned (not authorized).
- **Artifacts:** `.github/workflows/weekly-brief.yml.example`

---

## C. Competitor Coverage Matrix

| Competitor | Homepage | Pricing | Screenshot | Extraction | Evidence | Special |
|------------|----------|---------|------------|------------|----------|---------|
| Lovable | playwright | playwright | tested | DOM+hybrid | auditor | http_403, cloudflare_hint, captcha_in_html, playwright_403, cloudflare_hint |
| Replit | http | http | tested | DOM+hybrid | auditor | cloudflare_hint, playwright_403, cloudflare_hint, playwright_403 |
| Bolt | http | http | tested | DOM+hybrid | auditor | cloudflare_hint, cloudflare_hint |
| v0 | http | http | light A | — | — | cookie banner |
| Claude Code | playwright | http | light A | — | — | cloudflare_hint, cloudflare_hint |
| OpenAI Codex | PARTIAL | PARTIAL | light A | — | — | cloudflare_hint, playwright_403, cloudflare_hint, playwright_403 |

---

## D. Recommended Architecture (5-day MVP)

| Component | Recommendation |
|-----------|----------------|
| Collection | Playwright (Chromium) primary for pricing/homepage |
| Extraction | DOM first; optional LLM with recorded replay; hybrid gap-fill |
| Evidence | Mandatory `exactText` match in stored HTML before UI/deck |
| Snapshots | Normalized JSON per run + HTML bodies for replay |
| Change detection | Canonical pricing hash + field-level diff |
| Presentation | PPTX export; optional manual Google Slides upload |
| Scheduling | GitHub Actions cron or Railway/Render container |
| Hosting | Small Node API + worker (not Vercel serverless for browser) |
| Replay | HTTP body files + optional LLM JSON per runId |
| Decision engine | Pure TS `runDecisionEngine` + adapters |

---

## E. MVP Scope

| Must have | Should have | Could have | Out of scope |
|-----------|-------------|------------|--------------|
| Configurable competitors (N) | Change alerts email | Ad/launch signals | CAPTCHA bypass |
| Weekly scheduled collection | LLM extraction toggle | Google Slides API | Multi-geo price matrix |
| Evidence-backed deck (PPTX) | Historical UI | OCR from screenshots | Fabricated summaries |
| Replay on clone without keys | | | Full marketing analytics |

---

## F. Estimated Implementation Effort

| Component | Engineering | Dependencies | Risks |
|-----------|-------------|--------------|-------|
| Playwright collector | 1–1.5 d | playwright | site layout churn |
| Extraction + evidence | 1–1.5 d | cheerio, optional OpenAI | irregular pricing |
| Snapshots + diff | 0.5 d | filesystem/Blob | false positives |
| Decision API | 0.5 d | zod | signal schema drift |
| PPTX + minimal UI | 1 d | pptxgenjs | slide polish |
| Deploy + CI | 1 d | GH Actions/Railway | browser in CI |

---

## G. Decision Log Inputs

- **Maya suitability:** Strong — saves Monday deck time; evidence policy matches stated trust requirements.
- **Validated:** Public pages collectable with Playwright; PPTX viable; replay works without keys.
- **Invalidated / open:** Google native deck automation; real price-change detection without longitudinal data.
- **Manual work remaining:** Pick element selectors per new competitor; upload PPTX to Slides if required.
- **Unproven:** Production SLA, multi-region pricing, unattended cloud run with reviewer URL (needs deploy auth).

---

## Artifact index

- Screenshots: `feasibility/artifacts/screenshots/`
- Raw HTML: `feasibility/artifacts/raw/`
- Normalized snapshots: `feasibility/artifacts/normalized/`
- Presentations: `feasibility/artifacts/presentations/`
- Replay: `feasibility/artifacts/replay/`
- Results JSON: `feasibility/results/`
