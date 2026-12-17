import * as cheerio from "cheerio";
import type { PricingPlanRow } from "@/src/core/pricing";

export type SiteHook = "bolt" | "lovable" | "replit" | "generic";

const PRICE_RE =
  /(?:US\$|\$|€|£)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)|(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*(?:USD|EUR|GBP)/i;

const RENDERED_TEXT_RE = /<!-- briefloop-rendered-text\r?\n([\s\S]*?)\r?\n-->/;

const TIER_ANCHOR_RE =
  /\b(Free|Starter|Pro|Business|Teams|Team|Enterprise|Core|Hobby|Builder)\b/gi;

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

function parseInterval(text: string): string {
  const t = text.toLowerCase();
  if (/\/mo|per month|monthly|\/month/.test(t)) return "monthly";
  if (/\/yr|per year|annual|yearly|\/year/.test(t)) return "annual";
  return "unknown";
}

function billingBasisFromChunk(text: string): string {
  const t = text.toLowerCase();
  if (/per\s+paid\s+seat|per\s+seat|\/\s*seat\b|per\s+user|\/\s*user/.test(t)) return "per_seat";
  if (/per month|\/mo|monthly|billed monthly/.test(t)) return "flat_monthly";
  if (/annual|\/yr|yearly|billed annually/.test(t)) return "annual";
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

function capitalizeTier(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower === "team") return "Teams";
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

function isMarketingTeamsMention(text: string, index: number): boolean {
  const left = text.slice(Math.max(0, index - 28), index).toLowerCase();
  return /\bfor\s+$/.test(left) || /\bdesigned\s+for\s+$/.test(left) || /\bbuilt\s+for\s+$/.test(left);
}

function isHeadingLikeAnchor(text: string, index: number): boolean {
  if (isMarketingTeamsMention(text, index)) return false;
  if (index <= 2) return true;
  const prev = text[index - 1] ?? " ";
  return /[\s([|•·\-–—]/.test(prev);
}

/** Discover pricing-card anchors in rendered text (generic plan boundaries). */
export function discoverPlanAnchors(renderedText: string): { planName: string; index: number }[] {
  const anchors: { planName: string; index: number }[] = [];
  let match: RegExpExecArray | null;
  const re = new RegExp(TIER_ANCHOR_RE.source, "gi");
  while ((match = re.exec(renderedText)) !== null) {
    const idx = match.index;
    const word = match[1]!;
    if (!isHeadingLikeAnchor(renderedText, idx)) continue;
    const planName = capitalizeTier(word);
    if (anchors.some((a) => a.planName.toLowerCase() === planName.toLowerCase())) continue;
    anchors.push({ planName, index: idx });
  }
  anchors.sort((a, b) => a.index - b.index);
  return anchors;
}

function segmentEndsAt(text: string, start: number, nextIndex: number | undefined): number {
  const maxSpan = 320;
  if (nextIndex !== undefined) return Math.min(nextIndex, start + maxSpan);
  return Math.min(text.length, start + maxSpan);
}

function extractFromRenderedComment(html: string, siteHook: SiteHook): PricingPlanRow[] {
  const m = html.match(RENDERED_TEXT_RE);
  if (!m?.[1]) return [];
  const text = m[1];
  const anchors = discoverPlanAnchors(text);
  const rows: PricingPlanRow[] = [];

  for (let i = 0; i < anchors.length; i++) {
    const anchor = anchors[i]!;
    const end = segmentEndsAt(text, anchor.index, anchors[i + 1]?.index);
    const segment = text.slice(anchor.index, end);
    const trimmed = segment.trimStart();
    if (!trimmed.toLowerCase().startsWith(anchor.planName.toLowerCase())) continue;

    const amount = amountFromText(segment);
    if (amount === null) continue;
    const nameLower = anchor.planName.toLowerCase();
    if (nameLower === "enterprise" && amount === 0) continue;
    if (nameLower === "team" && amount === 0) continue;

    if (
      rows.some(
        (r) => r.planKey === planKey(anchor.planName) && r.amountText.includes(String(amount)),
      )
    ) {
      continue;
    }

    rows.push({
      planKey: planKey(anchor.planName),
      planName: anchor.planName,
      amountText: `$${amount}`,
      currency: currencyFromText(segment),
      interval: parseInterval(segment),
      evidenceSnippet: segment.slice(0, 240),
      billingBasis: billingBasisFromChunk(segment),
    });
  }

  return applySiteHookFilters(rows, siteHook);
}

function applySiteHookFilters(rows: PricingPlanRow[], siteHook: SiteHook): PricingPlanRow[] {
  if (siteHook === "lovable" && rows.length > 0) {
    return rows.filter((r) => {
      const name = r.planName.toLowerCase();
      const snippet = r.evidenceSnippet.toLowerCase();
      const amount = Number(r.amountText.replace(/[^\d.]/g, ""));
      if (name === "teams" || name === "team") {
        const anchors = discoverPlanAnchors(snippet);
        if (!anchors.some((a) => a.planName.toLowerCase() === "teams")) return false;
      }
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
      billingBasis: billingBasisFromChunk(text),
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