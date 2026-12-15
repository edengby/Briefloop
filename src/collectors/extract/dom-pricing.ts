import * as cheerio from "cheerio";
import type { PricingPlanRow } from "@/src/core/pricing";

export type SiteHook = "bolt" | "lovable" | "replit" | "generic";

const PRICE_RE =
  /(?:US\$|\$|€|£)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)|(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*(?:USD|EUR|GBP)/i;

function parseInterval(text: string): string {
  const t = text.toLowerCase();
  if (/\/mo|per month|monthly|\/month/.test(t)) return "monthly";
  if (/\/yr|per year|annual|yearly|\/year/.test(t)) return "annual";
  return "unknown";
}

function currencyFromText(text: string): string {
  if (text.includes("€")) return "EUR";
  if (text.includes("£")) return "GBP";
  if (/\$|USD/.test(text)) return "USD";
  return "unknown";
}

function planKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function extractFromBlocks(html: string, limit: number): PricingPlanRow[] {
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();
  const rows: PricingPlanRow[] = [];
  const candidates = $('[class*="plan"], [class*="pricing"], [class*="tier"], article, li').toArray();

  for (const el of candidates) {
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (text.length < 8 || !PRICE_RE.test(text)) continue;
    const planName =
      $(el).find("h1,h2,h3,h4,strong").first().text().trim() ||
      text.split(/[\n$]/)[0]?.trim().slice(0, 40) ||
      `Plan ${rows.length + 1}`;
    const priceMatch = text.match(PRICE_RE);
    rows.push({
      planKey: planKey(planName),
      planName,
      amountText: priceMatch?.[0] ?? "unknown",
      currency: currencyFromText(text),
      interval: parseInterval(text),
      evidenceSnippet: text.slice(0, 240),
    });
    if (rows.length >= limit) break;
  }
  return rows;
}

/** Single shared extractor; site hooks adjust heuristics only. */
export function extractPricingFromDom(html: string, siteHook: SiteHook): PricingPlanRow[] {
  const limit = siteHook === "generic" ? 8 : 6;
  let rows = extractFromBlocks(html, limit);
  if (siteHook === "lovable" && rows.length > 0) {
    rows = rows.filter((r) => {
      const name = r.planName.toLowerCase();
      const snippet = r.evidenceSnippet.toLowerCase();
      const amount = Number(r.amountText.replace(/[^\d.]/g, ""));
      if (name.includes("pro") && amount === 50 && !snippet.includes("pro")) return false;
      if (name.includes("business") && snippet.includes("pro") && !snippet.includes("business"))
        return false;
      return true;
    });
  }
  if (siteHook === "bolt" && rows.length > 0) {
    rows = rows.filter((r) => {
      const snippet = r.evidenceSnippet.toLowerCase();
      if (!r.amountText.includes("$")) return true;
      const amount = Number(r.amountText.replace(/[^\d.]/g, ""));
      if (r.planName.toLowerCase().includes("business") && amount === 10) return false;
      return snippet.includes(r.planName.toLowerCase().slice(0, 4)) || r.planName.length < 20;
    });
  }
  return rows;
}