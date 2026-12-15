import { describe, expect, it } from "vitest";
import { competitorKey, isOfficialPricingSource } from "@/src/core/source-trust";

describe("source-trust", () => {
  it("rejects sponsored and social channels", () => {
    expect(isOfficialPricingSource("Lovable", "https://ads.example/pricing")).toBe(false);
    expect(isOfficialPricingSource("Lovable", "reddit.com/r/foo/pricing")).toBe(false);
    expect(isOfficialPricingSource("Unknown", "lovable.dev/pricing")).toBe(false);
  });

  it("accepts official pricing paths for scoped competitors", () => {
    expect(isOfficialPricingSource("Lovable", "lovable.dev/pricing")).toBe(true);
    expect(competitorKey("Bolt.new")).toBe("boltnew");
    expect(isOfficialPricingSource("Bolt", "stackblitz.com/plans")).toBe(true);
  });
});