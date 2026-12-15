import * as cheerio from "cheerio";
import type { PricingPlanRow } from "@/src/core/pricing";

export type SiteHook = "bolt" | "lovable" | "replit" | "generic";

const PRICE_RE =
  /(?:US\$|\$|€|£)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)|(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*(?:USD|EUR|GBP)/i;

const RENDERED_TEXT_RE = /<!-- briefloop-rendered-text\n([\s\S]*?)\n-->/;

const KNOWN_TIERS = [
  "free",
  "starter",
  "pro",
  "business",
  "teams",
  "team",
  "enterprise",
] as const;

function amountFromText(text: string): number | null {
  const match = text.match(PRICE_RE);
  if (match) {
    const raw = match[1] ?? match[2];
    if (raw) return Number(raw.replace(/,/g, ""));
  }
  const bare = text.match(/\b(\d{1,3})\s*(?:\/\s*mo|\/\s*month|per month)/i);
  if (bare) return Number(bare[1]);
  return null;
}

function extractFromRenderedComment(html: string, siteHook: SiteHook): PricingPlanRow[] {
  const m = html.match(RENDERED_TEXT_RE);
  if (!m?.[1]) return [];
  const text = m[1];
  const rows: PricingPlanRow[] = [];
  for (const tier of KNOWN_TIERS) {
    const tierRe = new RegExp(`\\b(${tier})\\b[\\s\\S]{0,220}`, "gi");
    let match: RegExpExecArray | null;
    while ((match = tierRe.exec(text)) !== null) {
      const chunk = match[0];
      const amount = amountFromText(chunk);
      if (amount === null) continue;
      const planName = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
      const nameLower = planName.toLowerCase();
      const chunkLower = chunk.toLowerCase();
      if (!chunkLower.includes(nameLower)) continue;
      if (
        (nameLower === "team" || nameLower === "teams") &&
        !/\bteams?\b/.test(chunkLower.slice(0, 40))
      )
        continue;
      if (nameLower === "enterprise" && amount === 0) continue;
      if (nameLower === "team" && amount === 0) continue;
      if (rows.some((r) => r.planKey === planKey(planName) && r.amountText.includes(String(amount))))
        continue;
      rows.push({
        planKey: planKey(planName),
        planName,
        amountText: `$${amount}`,
        currency: currencyFromText(chunk),
        interval: parseInterval(chunk),
        evidenceSnippet: chunk.slice(0, 240),
      });
    }
  }
  return applySiteHookFilters(rows, siteHook);
}

function applySiteHookFilters(rows: PricingPlanRow[], siteHook: SiteHook): PricingPlanRow[] {
  if (siteHook === "lovable" && rows.length > 0) {
    return rows.filter((r) => {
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
    return rows.filter((r) => {
      const snippet = r.evidenceSnippet.toLowerCase();
      if (!r.amountText.includes("$")) return true;
      const amount = Number(r.amountText.replace(/[^\d.]/g, ""));
      if (r.planName.toLowerCase().includes("business") && amount === 10) return false;
      return snippet.includes(r.planName.toLowerCase().slice(0, 4)) || r.planName.length < 20;
    });
  }
  return rows;
}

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
  const hasRendered = RENDERED_TEXT_RE.test(html);
  let rows =
    hasRendered && siteHook !== "generic"
      ? extractFromRenderedComment(html, siteHook)
      : extractFromBlocks(html, limit);
  if (rows.length === 0 && hasRendered) {
    rows = extractFromRenderedComment(html, siteHook);
  }
  if (rows.length === 0) {
    rows = extractFromBlocks(html, limit);
  }
  return applySiteHookFilters(rows, siteHook);
}