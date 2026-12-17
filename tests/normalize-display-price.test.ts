import { describe, expect, it } from "vitest";
import { normalizeDisplayedAmountText } from "@/src/pricing-extraction/normalize-display-price";
import { describePricesInElement } from "@/src/pricing-extraction/pricing-html-evidence";
import * as cheerio from "cheerio";

describe("normalizeDisplayedAmountText", () => {
  it("keeps current price when two amounts were concatenated", () => {
    expect(normalizeDisplayedAmountText("$20 $18 / month, billed annually", 18)).toBe(
      "$18 / month, billed annually",
    );
  });
});

describe("describePricesInElement", () => {
  it("marks strikethrough amounts as compare-at", () => {
    const html = `<article><h3>Core</h3><span style="text-decoration:line-through">$20</span><span>$18</span> / month</article>`;
    const $ = cheerio.load(html);
    const el = $("article")[0]!;
    const ann = describePricesInElement($, el);
    expect(ann).toMatch(/compare-at:\$20/);
    expect(ann).toMatch(/current:\$18/);
  });
});