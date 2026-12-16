import { describe, expect, it } from "vitest";
import { slideLabel } from "@/lib/slide-labels";
import type { SlideDefinition } from "@/src/presentation/slide-model";

const summary: SlideDefinition = {
  type: "summary",
  title: "t",
  generatedAt: "x",
  comparisonPeriod: "p",
  baselineRunId: null,
  baselineStatus: "first_run",
  findings: [],
  noVerifiedChanges: true,
};

describe("slideLabel", () => {
  it("labels summary and competitor slides", () => {
    expect(slideLabel(summary, 0)).toMatch(/Slide 1: Summary/);
    const comp: SlideDefinition = {
      type: "competitor",
      competitorId: "lovable",
      competitorName: "Lovable",
      captureKind: "home",
      imagePath: "",
      captureId: "c",
      capturedAt: "x",
      plans: [],
      sourceUrl: "https://example.com",
      requestedUrl: "https://example.com",
      status: "ok",
    };
    expect(slideLabel(comp, 1)).toBe("Slide 2: Lovable Home");
  });
});