import { describe, expect, it } from "vitest";
import {
  formatExecutivePricingSummary,
  rollupPricingComparisons,
} from "@/src/presentation/executive-summary";
import type { SlideDefinition } from "@/src/presentation/slide-model";

describe("executive pricing summary", () => {
  it("rollup counts unchanged vs changed comparison rows", () => {
    const slides: SlideDefinition[] = [
      {
        type: "competitor",
        competitorId: "lovable",
        competitorName: "Lovable",
        captureKind: "pricing",
        imagePath: "",
        captureId: "c1",
        capturedAt: "2026-12-17T10:00:00Z",
        plans: [],
        sourceUrl: "https://lovable.dev/pricing",
        requestedUrl: "https://lovable.dev/pricing",
        status: "ok",
        pricingVerified: true,
        comparisonRows: [
          {
            planKey: "pro",
            planName: "Pro",
            currentPriceText: "$25",
            previousPriceText: "$25",
            changeLabel: "No change",
            changeDirection: "none",
            currentCaptureId: "c1",
            currentObservedAt: "2026-12-17T10:00:00Z",
            currentSourceUrl: "https://lovable.dev/pricing",
          },
          {
            planKey: "teams",
            planName: "Teams",
            currentPriceText: "$30",
            previousPriceText: "$25",
            changeLabel: "↑ 20%",
            changeDirection: "increase",
            currentCaptureId: "c1",
            currentObservedAt: "2026-12-17T10:00:00Z",
            currentSourceUrl: "https://lovable.dev/pricing",
          },
        ],
      },
    ];

    const rollup = rollupPricingComparisons(slides);
    expect(rollup.competitorsWithVerifiedPricing).toBe(1);
    expect(rollup.unchanged).toBe(1);
    expect(rollup.increased).toBe(1);
    expect(rollup.plansCompared).toBe(2);

    const lines = formatExecutivePricingSummary(rollup, {
      totalCompetitors: 3,
      findingsCount: 0,
      marketEventsCount: 0,
    });
    expect(lines[0]).toContain("3 competitors");
    expect(lines[1]).toContain("1 plan price unchanged");
    expect(lines[1]).toContain("1 with verified increase or decrease");
    expect(lines.some((l) => l.includes("0 verified pricing changes vs scheduled baseline"))).toBe(
      true,
    );
    expect(lines.some((l) => l.includes("twice-daily monitoring"))).toBe(true);
  });
});