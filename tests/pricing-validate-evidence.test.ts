import { describe, expect, it } from "vitest";
import { validateExtractionCandidates } from "@/src/pricing-extraction/validate-candidates";
import type { PricingExtractionResponse } from "@/src/pricing-extraction/schema";

describe("validateExtractionCandidates evidence merge", () => {
  const rendered =
    "Pricing Plans Free $0 /month Plus Popular $30 $90 /user/month Business $100 /user/month Enterprise Custom";
  const html = `<!-- briefloop-rendered-text\n${rendered}\n-->\n<p>${rendered}</p>`;

  it("accepts per-user billing and plan name from row evidence when block is markers-only", () => {
    const response: PricingExtractionResponse = {
      extractionStatus: "ok",
      rows: [
        {
          planName: "Plus",
          price: 30,
          currency: "USD",
          displayedPriceText: "$30/user/month",
          displayInterval: "month",
          billingInterval: "monthly",
          billingBasis: "per_seat",
          priceType: "regular",
          evidenceBlockId: null,
          evidenceText: "Plus Popular $30",
        },
      ],
      coverageLimitations: [],
    };
    const result = validateExtractionCandidates({
      html,
      renderedText: rendered,
      response,
    });
    expect(result.verifiedPlans.map((p) => p.planName)).toEqual(["Plus"]);
    expect(result.verifiedPlans[0]?.amountText).toContain("30");
  });
});