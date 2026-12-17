import { describe, expect, it } from "vitest";
import { validateExtractionCandidates } from "@/src/pricing-extraction/validate-candidates";
import type { PricingExtractionResponse } from "@/src/pricing-extraction/schema";
import { mapAiInterval } from "@/src/pricing-extraction/map-ai-interval";

describe("AI-first pricing validation", () => {
  const body =
    "Pricing Replit Core $20 per month Pro $100 per month toggle shows Monthly selected.";
  const html = `<!-- briefloop-rendered-text\n${body}\n--><main>${body}</main>`;

  it("uses model displayInterval without regex override from page toggle", () => {
    const response: PricingExtractionResponse = {
      extractionStatus: "ok",
      rows: [
        {
          planName: "Core",
          price: 20,
          currency: "USD",
          displayedPriceText: "$20/month",
          displayInterval: "monthly",
          billingInterval: "monthly",
          billingCommitment: "monthly",
          billingBasis: "flat",
          priceType: "regular",
          evidenceBlockId: null,
          evidenceText: "Core $20 per month",
        },
      ],
      promotions: [],
      coverageLimitations: [],
      rejectedRows: [],
      ambiguityReasons: [],
    };
    const out = validateExtractionCandidates({
      html,
      renderedText: body,
      response,
    });
    expect(out.verifiedPlans[0]?.interval).toBe("monthly");
    expect(out.verifiedPlans[0]?.amountText).toBe("$20/month");
  });

  it("mapAiInterval normalizes model enums only", () => {
    expect(mapAiInterval("month")).toBe("monthly");
    expect(mapAiInterval("yearly")).toBe("annual");
    expect(mapAiInterval(null)).toBe("unknown");
  });
});