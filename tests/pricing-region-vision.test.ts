import { describe, expect, it } from "vitest";
import { pricingRegionVisionEnabled } from "@/src/config/pipeline";

describe("pricing region vision config", () => {
  it("is off without OPENAI_API_KEY", () => {
    const prevKey = process.env.OPENAI_API_KEY;
  const prevFlag = process.env.BRIEFLOOP_PRICING_REGION_VISION;
    delete process.env.OPENAI_API_KEY;
    process.env.BRIEFLOOP_PRICING_REGION_VISION = "1";
    expect(pricingRegionVisionEnabled()).toBe(false);
    process.env.OPENAI_API_KEY = prevKey;
    process.env.BRIEFLOOP_PRICING_REGION_VISION = prevFlag;
  });

  it("respects BRIEFLOOP_PRICING_REGION_VISION=0", () => {
    const prevKey = process.env.OPENAI_API_KEY;
    const prevFlag = process.env.BRIEFLOOP_PRICING_REGION_VISION;
    process.env.OPENAI_API_KEY = "sk-test";
    process.env.BRIEFLOOP_PRICING_REGION_VISION = "0";
    expect(pricingRegionVisionEnabled()).toBe(false);
    process.env.OPENAI_API_KEY = prevKey;
    process.env.BRIEFLOOP_PRICING_REGION_VISION = prevFlag;
  });
});