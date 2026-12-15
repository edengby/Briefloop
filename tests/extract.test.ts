import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractPricingFromDom } from "@/src/collectors/extract/dom-pricing";

describe("extractPricingFromDom", () => {
  it("extracts plan-scoped prices from recorded HTML", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/recorded/bolt-pricing-snippet.html"),
      "utf8",
    );
    const rows = extractPricingFromDom(html, "bolt");
    expect(rows.length).toBeGreaterThanOrEqual(1);
    const pro = rows.find((r) => r.planName.toLowerCase().includes("pro"));
    expect(pro?.amountText).toMatch(/\$25/);
  });
});