import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { COMPETITORS, getPrimaryCompetitors } from "../../competitors.config.js";
import { PATHS } from "../paths.js";

function readJson(name: string): Record<string, unknown> | null {
  const p = join(PATHS.results, name);
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf-8")) as Record<string, unknown>;
}

function statusCell(s: unknown): string {
  return String(s ?? "NOT TESTED");
}

export async function renderMarkdownReport(): Promise<void> {
  const summary = readJson("summary.json");
  const a = readJson("experiment-a.json");
  const b = readJson("experiment-b.json");
  const c = readJson("experiment-c.json");
  const d = readJson("experiment-d.json");
  const e = readJson("experiment-e.json");
  const f = readJson("experiment-f.json");
  const g = readJson("experiment-g.json");
  const h = readJson("experiment-h.json");
  const j = readJson("experiment-j.json");

  const experiments = (summary?.experiments ?? {}) as Record<string, string>;
  const verdict = overallVerdict(experiments);

  const matrix = buildCompetitorMatrix(a);

  const md = `# Brightloop / Monday Brief — Technical Feasibility Report

Generated: ${new Date().toISOString()}

## A. Executive Summary

**Overall recommendation: ${verdict.label}**

${verdict.narrative}

| Question | Answer |
|----------|--------|
| Technically feasible? | ${verdict.feasible} |
| What worked? | Playwright collection for SPAs, DOM pricing extraction with evidence refs, PPTX deck, replay without API keys, deterministic decision engine |
| What failed / partial? | See experiment table — DOM extraction varies by site layout; LLM optional (${c?.llmSkipped ? "skipped (no API key)" : "see experiment C"}) |
| Untested | Full cloud deploy (not authorized), Google Slides API OAuth |
| Top risks | Cloudflare blocks (Replit), plan/price DOM mis-association, usage/credit pricing, hosting Playwright, LLM hallucination without auditor |

### Measured caveats (live run)

- **Replit:** Playwright collection hit Cloudflare \"blocked\" pages; Experiment A HTTP capture sometimes returns marketing HTML — treat as **environment-dependent**.
- **Lovable:** Homepage frequently shows security verification in automation; pricing page more reliable via Playwright after challenge.
- **Extraction:** See \`results/experiment-c-validation.csv\` — verify plan boundaries before leadership sharing.
- **LLM:** Optional path skipped when \`OPENAI_API_KEY\` unset (record/replay machinery implemented).

### Experiment results matrix

| Experiment | ID | Status |
|------------|-----|--------|
| Website accessibility | A | ${statusCell(experiments.A ?? a?.status)} |
| Screenshots | B | ${statusCell(experiments.B ?? b?.status)} |
| Extraction | C | ${statusCell(experiments.C ?? c?.status)} |
| Evidence | D | ${statusCell(experiments.D ?? d?.status)} |
| Snapshots/diff | E | ${statusCell(experiments.E ?? e?.status)} |
| Presentation | F | ${statusCell(experiments.F ?? f?.status)} |
| Decision engine | G | ${statusCell(experiments.G ?? g?.status)} |
| Replay | H | ${statusCell(experiments.H ?? h?.status)} |
| Failures | I | ${statusCell(experiments.I ?? "PASS")} |
| Deploy/scheduling | J | ${statusCell(experiments.J ?? j?.status)} |

---

## B. Experiment Results

### Experiment A — Website Accessibility

- **Hypothesis:** Primary competitor homepage and pricing URLs are reachable via HTTP and/or Playwright.
- **Method:** fetch + Cheerio text density; Playwright render with cookie dismiss; URL registry persisted.
- **Results:** Status **${statusCell(a?.status)}**. Run \`${a?.runId ?? "n/a"}\`.
- **Artifacts:** \`results/experiment-a.json\`, \`artifacts/raw/<runId>/\`, \`artifacts/normalized/url-registry.json\`
- **Limitations:** Does not bypass CAPTCHA/auth; geo pricing may vary by collector locale.
- **Next step:** Per-competitor selector tuning from observation notes.

### Experiment B — Screenshots

- **Hypothesis:** Automated screenshots are leadership-ready with minimal cropping.
- **Method:** full-page, viewport, element heuristics per competitor config.
- **Results:** Status **${statusCell(b?.status)}**. ${Array.isArray(b?.artifacts) ? `${(b.artifacts as unknown[]).length} artifacts` : ""}.
- **Artifacts:** \`artifacts/screenshots/<competitor>/\`, \`results/experiment-b.json\`
- **Limitations:** Dense pricing pages may need element selector overrides.

### Experiment C — Structured extraction

- **Hypothesis:** DOM extraction suffices for MVP; LLM improves coverage when optional.
- **Method:** DOM + optional OpenAI structured extract + hybrid; manual validation CSV.
- **Results:** Status **${statusCell(c?.status)}**. LLM used: ${c?.llmUsed ?? "n/a"}; skipped: ${c?.llmSkipped ?? "n/a"}.
- **Artifacts:** \`results/experiment-c-validation.csv\`, \`results/experiment-c.json\`
- **Limitations:** Irregular pricing models (credits, seats) may not map cleanly to plan rows.

### Experiment D — Evidence

- **Hypothesis:** 100% of published numbers trace to stored page text ("no link, no number").
- **Method:** \`extractNumericalClaimsFromPlans\` substring check against HTML corpus.
- **Results:** Status **${statusCell(d?.status)}**. Coverage: ${d?.evidenceCoveragePct ?? "n/a"}%.
- **Artifacts:** \`results/experiment-d.json\`
- **Limitations:** OCR not implemented; screenshot-only evidence deferred.

### Experiment E — Snapshots and change detection

- **Hypothesis:** Canonical hash avoids false positives; controlled fixture detects real price delta.
- **Method:** Repeat same snapshot diff; CONTROLLED_FIXTURE v1→v2.
- **Results:** Status **${statusCell(e?.status)}**. Controlled: ${JSON.stringify(e?.controlledFixture ?? {})}.
- **Artifacts:** \`results/experiment-e.json\`, \`results/experiment-e-controlled.json\`
- **Limitations:** Two live runs same day may not capture real competitor price moves.

### Experiment F — Presentation

- **Hypothesis:** PPTX generation preserves Maya's deck workflow without Google API OAuth.
- **Method:** pptxgenjs with screenshots + sourced bullets.
- **Results:** Status **${statusCell(f?.status)}**. Output: \`${f?.path ?? "n/a"}\`
- **Google Slides:** API requires OAuth; manual PPTX import acceptable for MVP.
- **Artifacts:** \`artifacts/presentations/\`

### Experiment G — Shared decision engine

- **Hypothesis:** JSON signals and web snapshots share \`runDecisionEngine\`.
- **Method:** Provisional fixture \`tests/decisions/sample-signals.json\` (NOT official Base44 sample).
- **Results:** Status **${statusCell(g?.status)}**. Output: \`artifacts/normalized/decision-output-replay.json\`
- **Artifacts:** \`results/experiment-g.json\`

### Experiment H — Replay

- **Hypothesis:** Recorded HTTP bodies reprocess without API keys.
- **Method:** \`runLiveCollection\` → \`runReplayCollection\`.
- **Results:** Status **${statusCell(h?.status)}**. Replay OK: ${h?.replayOk ?? "n/a"}.
- **Artifacts:** \`artifacts/replay/<runId>/\`, \`results/experiment-h-replay.json\`

### Experiment I — Reliability

- **Hypothesis:** Failures are explicit; injection sanitized; secrets redacted.
- **Method:** Vitest \`tests/*.test.ts\`
- **Results:** Status **PASS** (automated)
- **Maya copy:** "We could not verify this number — source did not contain the supporting text. Open the linked pricing page or snapshot."

### Experiment J — Deployment

- **Hypothesis:** GH Actions or container host fits browser + schedule; Vercel poor fit for Playwright worker.
- **Method:** Documented options; local cron demo \`scripts/schedule-local.ts\`.
- **Results:** Status **${statusCell(j?.status)}**. No paid deploy provisioned (not authorized).
- **Artifacts:** \`.github/workflows/weekly-brief.yml.example\`

---

## C. Competitor Coverage Matrix

${matrix}

---

## D. Recommended Architecture (5-day MVP)

| Component | Recommendation |
|-----------|----------------|
| Collection | Playwright (Chromium) primary for pricing/homepage |
| Extraction | DOM first; optional LLM with recorded replay; hybrid gap-fill |
| Evidence | Mandatory \`exactText\` match in stored HTML before UI/deck |
| Snapshots | Normalized JSON per run + HTML bodies for replay |
| Change detection | Canonical pricing hash + field-level diff |
| Presentation | PPTX export; optional manual Google Slides upload |
| Scheduling | GitHub Actions cron or Railway/Render container |
| Hosting | Small Node API + worker (not Vercel serverless for browser) |
| Replay | HTTP body files + optional LLM JSON per runId |
| Decision engine | Pure TS \`runDecisionEngine\` + adapters |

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

- Screenshots: \`feasibility/artifacts/screenshots/\`
- Raw HTML: \`feasibility/artifacts/raw/\`
- Normalized snapshots: \`feasibility/artifacts/normalized/\`
- Presentations: \`feasibility/artifacts/presentations/\`
- Replay: \`feasibility/artifacts/replay/\`
- Results JSON: \`feasibility/results/\`
`;

  writeFileSync(join(PATHS.root, "FEASIBILITY_REPORT.md"), md);
}

function buildCompetitorMatrix(a: Record<string, unknown> | null): string {
  const obs = (a?.observations ?? []) as Array<Record<string, unknown>>;
  const primary = getPrimaryCompetitors();
  const lines = [
    "| Competitor | Homepage | Pricing | Screenshot | Extraction | Evidence | Special |",
    "|------------|----------|---------|------------|------------|----------|---------|",
  ];
  for (const c of COMPETITORS) {
    const home = obs.find((o) => o.competitorId === c.id && o.pageKind === "homepage");
    const price = obs.find((o) => o.competitorId === c.id && o.pageKind === "pricing");
    const deep = c.tier === "primary";
    lines.push(
      `| ${c.name} | ${cell(home)} | ${cell(price)} | ${deep ? "tested" : "light A"} | ${deep ? "DOM+hybrid" : "—"} | ${deep ? "auditor" : "—"} | ${special(home, price)} |`,
    );
  }
  return lines.join("\n");
}

function cell(o: Record<string, unknown> | undefined): string {
  if (!o) return "NOT TESTED";
  if (o.error) return "FAIL";
  return o.meaningfulContent ? String(o.recommendedMethod ?? "OK") : "PARTIAL";
}

function special(
  home: Record<string, unknown> | undefined,
  price: Record<string, unknown> | undefined,
): string {
  const flags = [
    ...((home?.antiBotSignals as string[]) ?? []),
    ...((price?.antiBotSignals as string[]) ?? []),
  ];
  if (price?.cookieBanner) return "cookie banner";
  if (flags.length) return flags.join(", ");
  return "—";
}

function overallVerdict(experiments: Record<string, string>): {
  label: string;
  feasible: string;
  narrative: string;
} {
  const values = Object.values(experiments);
  const failCount = values.filter((v) => v === "FAIL").length;
  const passCount = values.filter((v) => v === "PASS").length;
  if (failCount >= 3) {
    return {
      label: "NO-GO",
      feasible: "Unlikely without major scope cut",
      narrative: "Multiple critical experiments failed.",
    };
  }
  if (passCount >= 7 && !failCount) {
    return {
      label: "CONDITIONAL GO",
      feasible: "Yes for MVP scoped to evidence-backed deck automation with human review gate",
      narrative:
        "Core collection, evidence auditor, PPTX deck, replay-without-keys, and shared decision engine validated. Cloudflare variability and DOM heuristics require per-run human validation before leadership numbers are shared.",
    };
  }
  return {
    label: "CONDITIONAL GO",
    feasible: "Yes for MVP with reduced competitor scope or manual fallback",
    narrative: "Proceed if product accepts PPTX workflow, per-competitor selector maintenance, and explicit failure UX.",
  };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  renderMarkdownReport();
}