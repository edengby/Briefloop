import { describe, expect, it } from "vitest";
import { isOfficialPricingSource } from "@/src/core/source-trust";

describe("source trust", () => {
  it("accepts official pricing paths", () => {
    expect(isOfficialPricingSource("Lovable", "lovable.dev/pricing")).toBe(true);
    expect(isOfficialPricingSource("Bolt", "https://bolt.new/pricing")).toBe(true);
  });

  it("rejects sponsored and lookalike hosts", () => {
    expect(isOfficialPricingSource("Bolt", "sponsored post, ads.example")).toBe(false);
    expect(isOfficialPricingSource("Lovable", "lovable-dev.evil.example/pricing")).toBe(false);
  });

  it("rejects social rumor sources", () => {
    expect(isOfficialPricingSource("v0", "reddit.com/r/vibecoding")).toBe(false);
  });
});