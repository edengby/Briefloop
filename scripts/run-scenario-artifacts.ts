#!/usr/bin/env tsx
/**
 * Scenarios A/B/C — full recorded artifacts (controlled provenance).
 */
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { decide } from "@/src/core/decide";
import { parseCasesJson } from "@/src/core/schemas/parse-cases";
import { comparePricingEvidence } from "@/src/core/pricing-intelligence";
import { extractPricingFromDom } from "@/src/collectors/extract/dom-pricing";
import { writePptx } from "@/src/presentation/export-pptx";
import type { SlideDefinition, SlideModel } from "@/src/presentation/slide-model";

async function main(): Promise<void> {
const outDir = path.join(process.cwd(), "docs/verification/scenarios");
fs.mkdirSync(outDir, { recursive: true });

const runId = randomUUID().slice(0, 8);
const started = new Date().toISOString();

const scenarioAInput = {
  signals: [
    {
      id: "sc-a-ctrl-1",
      type: "pricing",
      competitor: "Lovable",
      source: "lovable.dev/pricing",
      text: "Pro plan shown at $25/month (was $20 last week).",
    },
  ],
};
const scenarioAResult = decide(parseCasesJson(scenarioAInput), { evidenceMode: "controlled" });

const html = fs.readFileSync(
  path.join(process.cwd(), "fixtures/controlled/lovable-pricing-snippet.html"),
  "utf8",
);
const plans = extractPricingFromDom(html, "lovable");
const scenarioBCompare = comparePricingEvidence(plans, plans);

const scenarioC = {
  comparable: false,
  changes: [],
  reason: "Baseline unavailable — first comparable capture.",
  safeAction: "Manually verify source before using pricing claims.",
  provenance: "controlled_failure",
};

async function writeScenario(
  key: "a" | "b" | "c",
  title: string,
  competitorSlides: SlideDefinition[],
  summaryExtra: Record<string, unknown>,
): Promise<void> {
  const summary: SlideDefinition = {
    type: "summary",
    title,
    generatedAt: started,
    comparisonPeriod: summaryExtra.comparisonPeriod as string,
    baselineRunId: (summaryExtra.baselineRunId as string | null) ?? null,
    baselineStatus: (summaryExtra.baselineStatus as "available" | "unavailable" | "first_run") ?? "first_run",
    findings: (summaryExtra.findings as []) ?? [],
    noVerifiedChanges: Boolean(summaryExtra.noVerifiedChanges),
    partialWarning: summaryExtra.partialWarning as string | undefined,
  };
  const model: SlideModel = {
    runId: `scenario-${key}-${runId}`,
    title,
    createdAt: started,
    evidenceMode: "controlled",
    slides: [summary, ...competitorSlides],
  };
  const base = path.join(outDir, `scenario-${key}`);
  fs.writeFileSync(`${base}-slide-model.json`, JSON.stringify(model, null, 2));
  await writePptx(model, `${base}-briefing.pptx`);
  fs.writeFileSync(
    `${base}-run-log.json`,
    JSON.stringify(
      {
        scenario: key,
        command: "npm run scenarios:artifacts",
        started_at: started,
        evidenceMode: "controlled",
        ...summaryExtra,
      },
      null,
      2,
    ),
  );
}

fs.writeFileSync(path.join(outDir, "scenario-a-result.json"), JSON.stringify(scenarioAResult, null, 2));
fs.writeFileSync(path.join(outDir, "scenario-b-compare.json"), JSON.stringify(scenarioBCompare, null, 2));
fs.writeFileSync(path.join(outDir, "scenario-c-failure.json"), JSON.stringify(scenarioC, null, 2));

const deckFindings =
  scenarioAResult.items.length > 0 && scenarioAResult.items[0]!.current && scenarioAResult.items[0]!.previous
    ? [
        {
          competitorId: "lovable",
          competitorName: "Lovable",
          change: {
            kind: "price_change" as const,
            planKey: "pro",
            planName: scenarioAResult.items[0]!.current.plan,
            direction: "increase" as const,
            previous: {
              amount: scenarioAResult.items[0]!.previous.amount,
              currency: scenarioAResult.items[0]!.previous.currency ?? "USD",
              interval: scenarioAResult.items[0]!.previous.interval ?? "monthly",
            },
            current: {
              amount: scenarioAResult.items[0]!.current.amount,
              currency: scenarioAResult.items[0]!.current.currency ?? "USD",
              interval: scenarioAResult.items[0]!.current.interval ?? "monthly",
            },
          },
          action: scenarioAResult.items[0]!.action,
          why: scenarioAResult.items[0]!.why,
          confidence: scenarioAResult.items[0]!.confidence,
          evidenceMode: "controlled",
        },
      ]
    : [];

await writeScenario("a", "Scenario A — controlled price change", [], {
  comparisonPeriod: "Controlled synthetic week-over-week (not a live market event)",
  baselineStatus: "available",
  baselineRunId: "controlled-baseline",
  findings: deckFindings,
  noVerifiedChanges: false,
  result: scenarioAResult,
});

await writeScenario("b", "Scenario B — no relevant change", [], {
  comparisonPeriod: "Identical verified fixture capture twice",
  baselineStatus: "available",
  baselineRunId: "controlled-baseline",
  findings: [],
  noVerifiedChanges: true,
  compare: scenarioBCompare,
});

await writeScenario("c", "Scenario C — unknown / missing baseline", [], {
  comparisonPeriod: "No scheduled baseline",
  baselineStatus: "unavailable",
  baselineRunId: null,
  findings: [],
  noVerifiedChanges: false,
  partialWarning: scenarioC.reason,
});

console.log("Wrote scenario artifacts to", outDir);
}

void main();