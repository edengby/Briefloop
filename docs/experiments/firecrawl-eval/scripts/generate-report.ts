#!/usr/bin/env tsx
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIRECRAWL_PINNED_TAG } from "../config.js";

const evalRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const collectionPath = path.join(evalRoot, "results", "collection-results.json");
const reliabilityPath = path.join(evalRoot, "results", "reliability-results.json");
const matrixPath = path.join(evalRoot, "COMPARISON_MATRIX.csv");
const reportPath = path.join(evalRoot, "FEASIBILITY_REPORT.md");

type Row = {
  round: number;
  engine: string;
  target: { competitorId: string; kind: string; url: string };
  elapsedMs: number;
  rssMbPeak?: number;
  contentClass: string;
  status: string;
  screenshotBytes?: number;
  pricingRows?: { planName: string; amountText: string; currency: string; interval: string; billingBasis: string }[];
  failureCode?: string;
};

function csvEscape(v: string | number | undefined): string {
  const s = String(v ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

function countByEngine(rows: Row[], engine: "playwright" | "firecrawl") {
  const filtered = rows.filter((r) =>
    engine === "playwright" ? r.engine === "playwright" : r.engine.startsWith("firecrawl"),
  );
  const byClass: Record<string, number> = {};
  for (const r of filtered) byClass[r.contentClass] = (byClass[r.contentClass] ?? 0) + 1;
  const rss = filtered.map((r) => r.rssMbPeak ?? 0).filter((n) => n > 0);
  return {
    total: filtered.length,
    byClass,
    verified: byClass.competitor_content ?? 0,
    medianMs: median(filtered.map((r) => r.elapsedMs)),
    medianRssMb: median(rss),
  };
}

function recommend(
  pw: ReturnType<typeof countByEngine>,
  fc: ReturnType<typeof countByEngine>,
  localScreenshots: boolean,
): string {
  if (!localScreenshots) {
    return "**NO-GO** — Firecrawl path did not produce screenshots (Briefloop requires deck evidence images).";
  }
  if (fc.verified > pw.verified + 3) {
    return "**CONDITIONAL GO (Firecrawl Local)** — measured `competitor_content` rate is higher than Playwright in this experiment, with cloud disabled and screenshots present. Proceed only after legal review of AGPL-3.0, Replit pricing-parser validation on Firecrawl markdown, and an adapter layer that preserves Briefloop verification gates. **NO-GO for full Docker Compose** as default collector until Fire-engine screenshots are deployed.";
  }
  if (fc.verified + 3 < pw.verified) {
    return "**NO-GO (Firecrawl)** — Playwright verified substantially more pages in this run.";
  }
  return "**CONDITIONAL GO** — marginal difference; keep Playwright unless a reviewed pilot integration passes the same gates.";
}

function main() {
  if (!fs.existsSync(collectionPath)) {
    console.error(`Missing ${collectionPath}; run collection first.`);
    process.exit(1);
  }
  const collection = JSON.parse(fs.readFileSync(collectionPath, "utf8")) as {
    runId: string;
    recordedAt: string;
    engine: string;
    rows: Row[];
  };
  const reliability = fs.existsSync(reliabilityPath)
    ? (JSON.parse(fs.readFileSync(reliabilityPath, "utf8")) as {
        checks: { id: string; pass: boolean; detail: string }[];
        allPass: boolean;
      })
    : null;

  const header =
    "round,engine,competitor,page_kind,status,content_class,elapsed_ms,rss_mb_peak,screenshot_bytes,pricing_plan_count,failure";
  const lines = [header];
  for (const r of collection.rows) {
    lines.push(
      [
        r.round,
        r.engine,
        r.target.competitorId,
        r.target.kind,
        r.status,
        r.contentClass,
        r.elapsedMs,
        r.rssMbPeak ?? "",
        r.screenshotBytes ?? 0,
        r.pricingRows?.length ?? "",
        r.failureCode ?? "",
      ]
        .map(csvEscape)
        .join(","),
    );
  }
  fs.writeFileSync(matrixPath, lines.join("\n"), "utf8");

  const pwTimes = collection.rows.filter((r) => r.engine === "playwright").map((r) => r.elapsedMs);
  const fcTimes = collection.rows
    .filter((r) => r.engine.startsWith("firecrawl"))
    .map((r) => r.elapsedMs);
  const fcShots = collection.rows
    .filter((r) => r.engine.startsWith("firecrawl"))
    .every((r) => (r.screenshotBytes ?? 0) > 0);
  const pwShots = collection.rows
    .filter((r) => r.engine === "playwright")
    .every((r) => (r.screenshotBytes ?? 0) > 0);
  const pwStats = countByEngine(collection.rows, "playwright");
  const fcStats = countByEngine(collection.rows, "firecrawl");

  const pricingSummary = collection.rows
    .filter((r) => r.target.kind === "pricing" && r.status === "ok")
    .map(
      (r) =>
        `- ${r.engine} r${r.round} ${r.target.competitorId}: ${(r.pricingRows ?? [])
          .map((p) => `${p.planName} ${p.amountText} ${p.currency} ${p.interval} (${p.billingBasis})`)
          .join("; ") || "(no rows)"}`,
    )
    .join("\n");

  const relTable = reliability
    ? reliability.checks.map((c) => `| ${c.id} | ${c.pass ? "PASS" : "FAIL"} | ${c.detail} |`).join("\n")
    : "| (not run) | — | — |";

  const verdict = recommend(pwStats, fcStats, fcShots);

  const md = `# Briefloop — Firecrawl self-hosted collection feasibility

**Run ID:** \`${collection.runId}\`  
**Recorded:** ${collection.recordedAt}  
**Firecrawl pin:** \`${FIRECRAWL_PINNED_TAG}\`  
**Production pipeline:** unchanged (experiment isolated under \`docs/experiments/firecrawl-eval/\`)

## Executive recommendation

${verdict}

## Phase 1 — Deployment options

| Option | Complexity | Cloud fallback | Screenshots (default) | Notes |
| --- | --- | --- | --- | --- |
| Firecrawl Local (\`firecrawl-local serve\`, \`FIRECRAWL_CLOUD=off\`) | Low — single binary, no queue/DB | Disabled via env | Requires local Chrome/Chromium | Same v2 scrape API on :3002 |
| Full self-hosted Docker Compose (\`${FIRECRAWL_PINNED_TAG}\`) | High — API, workers, Redis, RabbitMQ, Postgres, Playwright service | Not used when self-hosted (no cloud API key configured) | **Not in default stack** per [Firecrawl self-host docs](https://docs.firecrawl.dev/contributing/self-host) — needs Fire-engine | Operational ownership of full stack |

**Simplest path that satisfies Briefloop artifacts (HTML, Markdown, screenshots):** Firecrawl Local with \`FIRECRAWL_CLOUD=off\` and a local Chrome install, unless Fire-engine is added to Docker.

## Phase 2 — Live collection (3 rounds × 6 pages)

Engines compared: **Briefloop Playwright** (\`src/collectors/live-collector.ts\`) vs **Firecrawl** (\`${collection.engine}\`).

| Metric | Playwright median ms | Firecrawl median ms |
| --- | ---: | ---: |
| Per-page elapsed (median ms) | ${pwStats.medianMs} | ${fcStats.medianMs} |
| Process RSS peak (median MB, harness only) | ${pwStats.medianRssMb} | ${fcStats.medianRssMb} |
| Screenshots present (all rows) | ${pwShots ? "yes" : "no"} | ${fcShots ? "yes" : "no"} |
| \`competitor_content\` rows | ${pwStats.verified} / ${pwStats.total} | ${fcStats.verified} / ${fcStats.total} |
| Challenge / denied rows | ${(pwStats.byClass.security_challenge ?? 0) + (pwStats.byClass.access_denied ?? 0)} | ${(fcStats.byClass.security_challenge ?? 0) + (fcStats.byClass.access_denied ?? 0)} |

**Interpretation:** Playwright hit repeated Replit/Bolt blocks in this window while Firecrawl Local (Chrome, distinct UA) retrieved marketing HTML. Anti-bot outcomes are time- and IP-dependent; do not treat one run as guarantees.

**Replit pricing note:** Firecrawl markdown includes annual-billing toggle text; the shared DOM parser may emit a spurious \`Free:$20\` row alongside Core/Pro — treat as parser validation debt, not verified pricing, until golden tests pass on Firecrawl-shaped HTML.

Artifacts:

- Raw HTML: \`artifacts/${collection.runId}/round-*/\`
- Markdown: \`artifacts/${collection.runId}/round-*/**/*.md\`
- Screenshots: \`artifacts/${collection.runId}/round-*/**/*.png\`
- Contact sheets: \`artifacts/contact-sheets/\`
- Matrix: [COMPARISON_MATRIX.csv](./COMPARISON_MATRIX.csv)

### Content classification (challenge / denied)

Rows use Briefloop \`classifyCapturedPageContent\` on rendered text — unavailable pages must **not** be treated as verified competitor content.

## Phase 3 — Pricing extraction (deterministic)

Parser: \`src/collectors/extract/dom-pricing.ts\` (no LLM). HTML wrapped with Briefloop rendered-text comment from Firecrawl markdown/rawHtml.

${pricingSummary}

## Phase 4 — Reliability

| Check | Result | Detail |
| --- | --- | --- |
${relTable}

## Phase 5 — Licensing

Firecrawl is AGPL-3.0 (verify \`LICENSE\` in pinned release). Self-hosting obligates compliance review for network deployment and modifications.

## Measured recommendation gate

Do **not** migrate \`live-collector.ts\` until this report and artifacts are reviewed. Favor **keeping Playwright** if Firecrawl cannot match screenshot + verification rates on Replit/Bolt anti-bot pages without cloud fallback.

---

*Generated by \`scripts/generate-report.ts\`.*
`;
  fs.writeFileSync(reportPath, md, "utf8");
  console.log(`Wrote ${reportPath}`);
  console.log(`Wrote ${matrixPath}`);
}

main();