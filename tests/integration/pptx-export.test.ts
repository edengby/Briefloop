import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { assertValidPptxBuffer } from "@/lib/pptx-validate";
import { writePptx } from "@/src/presentation/export-pptx";
import type { SlideDefinition, SlideModel } from "@/src/presentation/slide-model";

function sevenSlideFixtureModel(runId: string): SlideModel {
  const mkComp = (
    id: string,
    name: string,
    kind: "home" | "pricing",
  ): SlideDefinition => ({
    type: "competitor",
    competitorId: id,
    competitorName: name,
    captureKind: kind,
    imagePath: "",
    captureId: `test-${id}-${kind}`,
    capturedAt: "2026-12-15T12:00:00.000Z",
    plans:
      kind === "pricing"
        ? [
            {
              planKey: "pro",
              planName: "Pro",
              amountText: "$25",
              currency: "USD",
              interval: "monthly",
              evidenceSnippet: "Pro $25",
            },
          ]
        : [],
    sourceUrl: `https://${id}.example/${kind}`,
    requestedUrl: `https://${id}.example/${kind}`,
    status: "ok",
    pricingVerified: kind === "pricing",
  });

  const slides: SlideDefinition[] = [
    {
      type: "summary",
      title: "Integration PPTX test",
      generatedAt: "2026-12-15T12:00:00.000Z",
      comparisonPeriod: "Test comparison period",
      baselineRunId: null,
      baselineStatus: "first_run",
      findings: [],
      noVerifiedChanges: true,
    },
  ];
  for (const id of ["lovable", "replit", "bolt"] as const) {
    const name = id.charAt(0).toUpperCase() + id.slice(1);
    slides.push(mkComp(id, name, "home"));
    slides.push(mkComp(id, name, "pricing"));
  }

  return {
    runId,
    title: "Integration PPTX test",
    createdAt: "2026-12-15T12:00:00.000Z",
    evidenceMode: "controlled",
    slides,
  };
}

describe("PPTX export structure", () => {
  const tempPaths: string[] = [];

  afterEach(() => {
    for (const p of tempPaths.splice(0)) {
      try {
        fs.unlinkSync(p);
      } catch {
        /* ignore */
      }
    }
  });

  it("writes a valid 7-slide 16:9 deck (not placeholder PK bytes)", async () => {
    const outPath = path.join(os.tmpdir(), `briefloop-pptx-${Date.now()}.pptx`);
    tempPaths.push(outPath);
    const model = sevenSlideFixtureModel("pptx-integration-run");
    await writePptx(model, outPath);
    const buffer = fs.readFileSync(outPath);
    expect(() => assertValidPptxBuffer(buffer, 7)).not.toThrow();
    expect(buffer.length).toBeGreaterThan(8_000);
  });
});