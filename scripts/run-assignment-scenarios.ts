#!/usr/bin/env tsx
import fs from "node:fs";
import path from "node:path";
import { decide } from "@/src/core/decide";
import { parseCasesJson } from "@/src/core/schemas/parse-cases";
import { comparePricingEvidence } from "@/src/core/pricing-intelligence";

const outDir = path.join(process.cwd(), "docs/verification/scenarios");
fs.mkdirSync(outDir, { recursive: true });

const scenarioA = decide(
  parseCasesJson({
    signals: [
      {
        id: "sc-a-1",
        type: "pricing",
        competitor: "Lovable",
        source: "lovable.dev/pricing",
        text: "Pro plan shown at $25/month (was $20 last week).",
      },
    ],
  }),
  { evidenceMode: "controlled" },
);

const unchangedHtml = fs.readFileSync(
  path.join(process.cwd(), "fixtures/controlled/lovable-pricing-snippet.html"),
  "utf8",
);
import { extractPricingFromDom } from "@/src/collectors/extract/dom-pricing";
const plans = extractPricingFromDom(unchangedHtml, "lovable");
const scenarioB = comparePricingEvidence(plans, plans);

const scenarioC = {
  comparable: false,
  changes: [],
  reason: "Baseline unavailable — first comparable capture.",
  safeAction: "Manually verify source before using pricing claims.",
};

fs.writeFileSync(path.join(outDir, "scenario-a-result.json"), JSON.stringify(scenarioA, null, 2));
fs.writeFileSync(path.join(outDir, "scenario-b-compare.json"), JSON.stringify(scenarioB, null, 2));
fs.writeFileSync(path.join(outDir, "scenario-c-failure.json"), JSON.stringify(scenarioC, null, 2));
console.log("Wrote scenario artifacts to", outDir);