#!/usr/bin/env tsx
/**
 * Synthetic QA bundle for docs/qa/pricing-comparison/ (not real market data).
 */
import fs from "node:fs";
import path from "node:path";
import { writePptx } from "@/src/presentation/export-pptx";
import type { SlideModel } from "@/src/presentation/slide-model";

const outDir = path.join(process.cwd(), "docs", "qa", "pricing-comparison");

const syntheticRows = [
  {
    planKey: "free",
    planName: "Free",
    currentPriceText: "$0/mo",
    previousPriceText: "$0/mo",
    changeLabel: "No change",
    changeDirection: "none" as const,
    currentCaptureId: "syn-cap-1",
    currentObservedAt: "2026-12-17T08:00:00Z",
    previousCaptureId: "syn-cap-0",
    previousObservedAt: "2026-12-16T20:00:00Z",
    currentSourceUrl: "https://example.invalid/synthetic/pricing",
    previousSourceUrl: "https://example.invalid/synthetic/pricing",
  },
  {
    planKey: "core",
    planName: "Core",
    currentPriceText: "$20/mo",
    previousPriceText: "$25/mo",
    changeLabel: "↓ 20%",
    changeDirection: "decrease" as const,
    currentCaptureId: "syn-cap-1",
    currentObservedAt: "2026-12-17T08:00:00Z",
    previousCaptureId: "syn-cap-0",
    previousObservedAt: "2026-12-16T20:00:00Z",
    currentSourceUrl: "https://example.invalid/synthetic/pricing",
    previousSourceUrl: "https://example.invalid/synthetic/pricing",
  },
  {
    planKey: "pro",
    planName: "Pro",
    currentPriceText: "$100/mo",
    previousPriceText: null,
    changeLabel: "—",
    changeDirection: "missing_previous" as const,
    currentCaptureId: "syn-cap-1",
    currentObservedAt: "2026-12-17T08:00:00Z",
    currentSourceUrl: "https://example.invalid/synthetic/pricing",
  },
];

const model: SlideModel = {
  runId: "synthetic-run",
  title: "SYNTHETIC — pricing comparison QA",
  createdAt: "2026-12-17T08:00:00Z",
  evidenceMode: "controlled",
  slides: [
    {
      type: "summary",
      title: "Synthetic summary",
      generatedAt: "2026-12-17T08:00:00Z",
      comparisonPeriod: "Synthetic fixture — not a market event",
      baselineRunId: null,
      baselineStatus: "first_run",
      findings: [],
      noVerifiedChanges: true,
    },
    {
      type: "competitor",
      competitorId: "synthetic",
      competitorName: "SyntheticCo",
      captureKind: "pricing",
      imagePath: "",
      captureId: "syn-cap-1",
      capturedAt: "2026-12-17T08:00:00Z",
      plans: [],
      sourceUrl: "https://example.invalid/synthetic/pricing",
      requestedUrl: "https://example.invalid/synthetic/pricing",
      presentationSourceUrl: "https://example.invalid/synthetic/pricing",
      status: "ok",
      pricingVerified: true,
      comparisonRows: syntheticRows,
    },
  ],
};

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const pptxPath = path.join(outDir, "synthetic-pricing-comparison.pptx");
  await writePptx(model, pptxPath);
  fs.writeFileSync(
    path.join(outDir, "synthetic-slide-model.json"),
    JSON.stringify(model, null, 2),
  );
  console.log("Wrote", pptxPath);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});