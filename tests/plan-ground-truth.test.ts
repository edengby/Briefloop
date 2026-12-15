import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractPricingFromDom } from "@/src/collectors/extract/dom-pricing";

describe("plan-ground-truth (T07)", () => {
  it("lovable: Pro price stays on Pro, not Business $50 bleed", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/controlled/lovable-pricing-snippet.html"),
      "utf8",
    );
    const rows = extractPricingFromDom(html, "lovable");
    const pro = rows.find((r) => r.planName.toLowerCase().includes("pro"));
    expect(pro?.amountText).toMatch(/\$25/);
    const business = rows.find((r) => r.planName.toLowerCase().includes("business"));
    expect(business?.amountText).toMatch(/\$50/);
  });
});