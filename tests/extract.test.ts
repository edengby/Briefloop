import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractPricingFromDom } from "@/src/collectors/extract/dom-pricing";

describe("extractPricingFromDom", () => {
  it("extracts from embedded rendered-text comment (live capture path)", () => {
    const html = `<!-- briefloop-rendered-text
Pro Designed for teams $25 / month Business $50 / month
-->
<html></html>`;
    const rows = extractPricingFromDom(html, "lovable");
    const pro = rows.find((r) => r.planKey === "pro");
    const business = rows.find((r) => r.planKey === "business");
    expect(pro?.amountText).toBe("$25");
    expect(business?.amountText).toBe("$50");
  });

  it("extracts from rendered-text comment with CRLF (Windows captures)", () => {
    const html =
      "<!-- briefloop-rendered-text\r\n" +
      "Free Get started $0 Core $20 per month\r\n" +
      "-->\r\n<html></html>";
    const rows = extractPricingFromDom(html, "replit");
    expect(rows.find((r) => r.planKey === "free")?.amountText).toBe("$0");
    expect(rows.find((r) => r.planKey === "core")?.amountText).toBe("$20");
  });

  it("falls back to block extraction when rendered comment is empty", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/recorded/bolt-pricing-snippet.html"),
      "utf8",
    );
    const withoutComment = html.replace(/<!-- briefloop-rendered-text[\s\S]*?-->/, "");
    const rows = extractPricingFromDom(withoutComment, "bolt");
    expect(rows.length).toBeGreaterThanOrEqual(1);
  });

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