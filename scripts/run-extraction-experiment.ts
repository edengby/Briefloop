#!/usr/bin/env tsx
/**
 * DECISIONS.md extraction experiment — frozen labels + two live captures per source.
 */
import fs from "node:fs";
import path from "node:path";
import { collectPage } from "@/src/collectors/live-collector";
import { extractPricingFromDom, type SiteHook } from "@/src/collectors/extract/dom-pricing";
import { validateExtractedInventory } from "@/src/core/pricing-intelligence";

const root = process.cwd();
const labels = JSON.parse(
  fs.readFileSync(path.join(root, "fixtures/extraction/ground-truth-labels.json"), "utf8"),
) as {
  frozenAt: string;
  method: string;
  sources: Record<
    string,
    {
      fixtureHtml: string | null;
      livePricingUrl?: string;
      expectedPlans: { planKey: string; planName: string; amount: number }[];
      liveExpectedPlans?: { planKey: string; planName: string; amount: number }[];
      misassociationChecks?: { forbidden: { planName: string; amount: number }; reason: string }[];
    }
  >;
};

type SourceResult = {
  phase: "fixture" | "live";
  source: string;
  passes: number;
  bothPassesComplete: boolean;
  correctPlans: number;
  expectedCount: number;
  misassociationViolations: string[];
  falseClaims: string[];
};

const PASS_COUNT = 2;
const successThreshold = 2;

function scorePass(
  phase: "fixture" | "live",
  pass: number,
  source: string,
  hook: SiteHook,
  html: string,
  spec: (typeof labels.sources)[string],
): Pick<SourceResult, "misassociationViolations" | "falseClaims" | "passOk"> {
  const expected =
    phase === "live"
      ? (spec.liveExpectedPlans ?? spec.expectedPlans)
      : spec.expectedPlans;
  const misassociationViolations: string[] = [];
  const falseClaims: string[] = [];

  if (expected.length === 0) {
    if (phase === "live" && spec.livePricingUrl) {
      falseClaims.push("No live ground-truth plans frozen for this source");
    } else if (!spec.fixtureHtml) {
      falseClaims.push("No frozen reference HTML");
    }
    return { misassociationViolations, falseClaims, passOk: false };
  }

  const rows = extractPricingFromDom(html, hook);
  const { verified, rejected } = validateExtractedInventory(rows);
  let passOk = true;
  for (const exp of expected) {
    const match = verified.find(
      (p) =>
        p.planKey === exp.planKey &&
        p.price.kind === "known" &&
        p.price.amount === exp.amount &&
        p.planName.toLowerCase().includes(exp.planName.toLowerCase()),
    );
    if (!match) {
      passOk = false;
      falseClaims.push(`pass ${pass}: missing/wrong ${exp.planName} $${exp.amount}`);
    }
  }
  for (const check of spec.misassociationChecks ?? []) {
    const bad = verified.find(
      (p) =>
        p.price.kind === "known" &&
        p.planName.toLowerCase().includes(check.forbidden.planName.toLowerCase()) &&
        p.price.amount === check.forbidden.amount,
    );
    if (bad) {
      passOk = false;
      misassociationViolations.push(`pass ${pass}: ${check.reason}`);
    }
  }
  if (rejected.some((p) => p.price.kind === "known")) {
    falseClaims.push(`pass ${pass}: unverified known-price row emitted`);
  }
  return { misassociationViolations, falseClaims, passOk };
}

async function liveHtmlTwice(
  source: string,
  url: string,
): Promise<{ pass1: string; pass2: string }> {
  const runId = `extraction-live-${source}`;
  const cap1 = await collectPage(runId, source, "pricing", url);
  const cap2 = await collectPage(runId, source, "pricing", url);
  if (cap1.status !== "ok" || !cap1.htmlPath) throw new Error(`${source} pass1 capture failed`);
  if (cap2.status !== "ok" || !cap2.htmlPath) throw new Error(`${source} pass2 capture failed`);
  return {
    pass1: fs.readFileSync(cap1.htmlPath, "utf8"),
    pass2: fs.readFileSync(cap2.htmlPath, "utf8"),
  };
}

async function main(): Promise<void> {
const results: SourceResult[] = [];
let fixtureComparable = 0;
let liveComparable = 0;

for (const [source, spec] of Object.entries(labels.sources)) {
  const hook = (source === "lovable" || source === "bolt" || source === "replit"
    ? source
    : "generic") as SiteHook;

  if (spec.fixtureHtml) {
    const html = fs.readFileSync(path.join(root, spec.fixtureHtml), "utf8");
    const fixtureRes: SourceResult = {
      phase: "fixture",
      source,
      passes: 0,
      bothPassesComplete: false,
      correctPlans: 0,
      expectedCount: spec.expectedPlans.length,
      misassociationViolations: [],
      falseClaims: [],
    };
    for (let pass = 1; pass <= PASS_COUNT; pass++) {
      const passRes = scorePass("fixture", pass, source, hook, html, spec);
      if (passRes.passOk) fixtureRes.passes += 1;
      fixtureRes.misassociationViolations.push(...passRes.misassociationViolations);
      fixtureRes.falseClaims.push(...passRes.falseClaims);
    }
    fixtureRes.bothPassesComplete =
      fixtureRes.passes === PASS_COUNT && spec.expectedPlans.length > 0;
    fixtureRes.correctPlans = fixtureRes.bothPassesComplete ? spec.expectedPlans.length : 0;
    results.push(fixtureRes);
    if (fixtureRes.bothPassesComplete) fixtureComparable += 1;
  }

  if (spec.livePricingUrl && (spec.liveExpectedPlans?.length ?? 0) > 0) {
    const { pass1, pass2 } = await liveHtmlTwice(source, spec.livePricingUrl);
    const liveExpected = spec.liveExpectedPlans ?? spec.expectedPlans;
    const p1 = scorePass("live", 1, source, hook, pass1, spec);
    const p2 = scorePass("live", 2, source, hook, pass2, spec);
    const merged: SourceResult = {
      phase: "live",
      source,
      passes: (p1.passOk ? 1 : 0) + (p2.passOk ? 1 : 0),
      bothPassesComplete: p1.passOk && p2.passOk,
      correctPlans: p1.passOk && p2.passOk ? liveExpected.length : 0,
      expectedCount: liveExpected.length,
      misassociationViolations: [
        ...p1.misassociationViolations,
        ...p2.misassociationViolations,
      ],
      falseClaims: [...p1.falseClaims, ...p2.falseClaims],
    };
    results.push(merged);
    if (merged.bothPassesComplete) liveComparable += 1;
  }
}

const report = {
  executedAt: new Date().toISOString(),
  groundTruthFrozenAt: labels.frozenAt,
  groundTruthMethod: labels.method,
  passCountPerSource: PASS_COUNT,
  fixtureComparableSources: fixtureComparable,
  liveComparableSources: liveComparable,
  comparableSourcesMeetingThreshold: { fixture: fixtureComparable, live: liveComparable },
  successThreshold,
  experimentPass:
    fixtureComparable >= successThreshold &&
    liveComparable >= successThreshold &&
    results.every((r) => r.misassociationViolations.length === 0),
  failureBoundaryHit:
    fixtureComparable < successThreshold ||
    liveComparable < successThreshold ||
    results.some((r) => r.misassociationViolations.length > 0),
  results,
};

const outDir = path.join(root, "docs/verification");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "extraction-experiment-2025-12-15.json");
fs.writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
console.log("Wrote", outFile);
process.exit(report.experimentPass ? 0 : 1);
}

void main();