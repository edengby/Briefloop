import { describe, expect, it } from "vitest";
import { buildPricingExtractionRunDetail } from "@/src/pricing-extraction/extraction-run-log";
import type { PricingExtractionResult } from "@/src/pricing-extraction/extract-pricing";

describe("buildPricingExtractionRunDetail", () => {
  it("includes per-row rejection reasons for run_events", () => {
    const extraction: PricingExtractionResult = {
      provider: "openai",
      verifiedPlans: [],
      verifiedPromotions: [],
      billingToggleState: "ambiguous",
      coverageLimitations: ["toggle unclear"],
      attestationMethods: {},
      rejected: [
        {
          row: {
            planName: "Pro",
            price: 25,
            currency: "USD",
            displayedPriceText: "$25",
            displayInterval: "monthly",
            billingInterval: "monthly",
            billingCommitment: null,
            billingBasis: "flat",
            priceType: "regular",
            evidenceBlockId: "block-9",
            evidenceText: "Pro plan twenty-five per month",
          },
          reason: "model evidence quote not found in capture",
        },
      ],
      rawResponse: {
        extractionStatus: "ok",
        rows: [],
        coverageLimitations: [],
        rejectedRows: [],
        ambiguityReasons: [],
        promotions: [],
      },
    };

    const detail = buildPricingExtractionRunDetail("bolt", "Bolt", extraction);
    expect(detail.rejectedCount).toBe(1);
    expect(detail.rejected[0]?.reason).toBe("model evidence quote not found in capture");
    expect(detail.rejected[0]?.planName).toBe("Pro");
    expect(detail.billingToggleState).toBe("ambiguous");
  });
});