import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { extractPricingFromDom, type SiteHook } from "@/src/collectors/extract/dom-pricing";
import { decide } from "@/src/core/decide";
import { loadCasesFile } from "@/src/core/schemas/parse-cases";
import { comparePricingEvidence } from "@/src/core/pricing-intelligence";
import { writePptx } from "@/src/presentation/export-pptx";
import type { SlideDefinition, SlideModel } from "@/src/presentation/slide-model";

const RECORDINGS: { hook: SiteHook; file: string; competitorId: string; name: string }[] = [
  { hook: "lovable", file: "lovable-pricing-snippet.html", competitorId: "lovable", name: "Lovable" },
  { hook: "bolt", file: "bolt-pricing-snippet.html", competitorId: "bolt", name: "Bolt" },
];

export function assertProofNetworkPolicy(): void {
  if (process.env.BRIEFLOOP_PROOF_ALLOW_NETWORK === "1") return;
  if (process.env.BRIEFLOOP_PROOF !== "1") {
    process.env.BRIEFLOOP_PROOF = "1";
  }
}

export async function runReplayProof(outDir: string): Promise<{ errors: string[]; log: string[] }> {
  const root = process.cwd();
  const errors: string[] = [];
  const log: string[] = [];
  fs.mkdirSync(outDir, { recursive: true });

  const samplePath = path.join(root, "fixtures/controlled/assignment-sample-cases.json");
  const assignmentOut = decide(loadCasesFile(samplePath), { evidenceMode: "recorded" });
  fs.writeFileSync(
    path.join(outDir, "assignment-sample-result.json"),
    `${JSON.stringify(assignmentOut, null, 2)}\n`,
  );
  log.push("decide() on assignment sample");

  const runId = `proof-${randomUUID().slice(0, 8)}`;
  const slideCompetitors: SlideDefinition[] = [];
  for (const rec of RECORDINGS) {
    const htmlPath = path.join(root, "fixtures/recorded", rec.file);
    if (!fs.existsSync(htmlPath)) {
      errors.push(`missing recording ${rec.file}`);
      continue;
    }
    const html = fs.readFileSync(htmlPath, "utf8");
    const plans = extractPricingFromDom(html, rec.hook);
    const cmp = comparePricingEvidence([], plans);
    slideCompetitors.push(
      {
        type: "competitor",
        competitorId: rec.competitorId,
        competitorName: rec.name,
        captureKind: "pricing",
        imagePath: "",
        captureId: `rec-${rec.competitorId}`,
        capturedAt: new Date().toISOString(),
        plans,
        sourceUrl: `recorded://${rec.file}`,
        requestedUrl: `recorded://${rec.file}`,
        status: "ok",
        freshnessLabel: "Recorded replay",
        pricingVerified: plans.length > 0,
      },
      {
        type: "competitor",
        competitorId: rec.competitorId,
        competitorName: rec.name,
        captureKind: "home",
        imagePath: "",
        captureId: `rec-${rec.competitorId}-home`,
        capturedAt: new Date().toISOString(),
        plans: [],
        sourceUrl: `recorded://${rec.file}`,
        requestedUrl: `recorded://${rec.file}`,
        status: "unavailable",
        freshnessLabel: "Home not in recording",
      },
    );
    if (cmp.reason) log.push(`${rec.competitorId}: ${cmp.reason}`);
  }

  const unchanged = comparePricingEvidence(
    extractPricingFromDom(
      fs.readFileSync(path.join(root, "fixtures/recorded/lovable-pricing-snippet.html"), "utf8"),
      "lovable",
    ),
    extractPricingFromDom(
      fs.readFileSync(path.join(root, "fixtures/recorded/lovable-pricing-snippet.html"), "utf8"),
      "lovable",
    ),
  );
  if (unchanged.changes.length > 0) errors.push("unchanged scenario emitted changes");

  const model: SlideModel = {
    runId,
    title: "Briefloop proof replay",
    createdAt: new Date().toISOString(),
    evidenceMode: "recorded",
    slides: [
      {
        type: "summary",
        title: "Briefloop proof replay",
        generatedAt: new Date().toISOString(),
        comparisonPeriod: "Recorded fixtures — zero-key replay",
        baselineRunId: null,
        baselineStatus: "first_run",
        findings: [],
        noVerifiedChanges: true,
      },
      ...slideCompetitors,
    ],
  };

  const pptxPath = path.join(outDir, "proof-briefing.pptx");
  const modelPath = path.join(outDir, "slide-model.json");
  fs.writeFileSync(modelPath, JSON.stringify(model, null, 2));
  await writePptx(model, pptxPath);
  log.push("pptx + slide model written");

  fs.writeFileSync(
    path.join(outDir, "manifest.json"),
    `${JSON.stringify({ evidence_mode: "recorded", recordings: RECORDINGS.map((r) => r.file) }, null, 2)}\n`,
  );

  return { errors, log };
}