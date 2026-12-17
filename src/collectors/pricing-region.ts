import * as cheerio from "cheerio";
import type { Element } from "domhandler";
import {
  buildRichEvidenceBlocks,
  formatRichBlocksForModel,
} from "@/src/pricing-extraction/pricing-html-evidence";
export type PricingRegionMeta = {
  method:
    | "playwright_locator"
    | "dom_fraction"
    | "rendered_text_fraction"
    | "openai_vision"
    | "site_fallback"
    | "unavailable";
  selector?: string;
  /** 0–1 vertical span on full-page screenshot */
  yStart?: number;
  yEnd?: number;
  limitation?: string;
};

const PRICING_REGION_SELECTORS = [
  "#pricing",
  '[id*="pricing" i]',
  '[class*="pricing" i]',
  '[class*="pricing-plan" i]',
  '[class*="price-table" i]',
  '[data-testid*="pricing" i]',
];

export function detectPricingRegionSelector(html: string): string | null {
  const $ = cheerio.load(html);
  const candidates = PRICING_REGION_SELECTORS;
  for (const sel of candidates) {
    try {
      if ($(sel).length > 0) return sel;
    } catch {
      /* invalid selector for cheerio */
    }
  }
  return null;
}

type CheerioEl = Element;

const PLAN_CARD_NAME_SIGNAL = /\b(Free|Pro|Business|Enterprise|Teams|Core|Starter|Hobby)\b/i;

/** Collect DOM indices of nodes that plausibly belong to pricing cards (union for crop band). */
export function collectPricingCardNodeIndices(html: string): number[] {
  const $ = cheerio.load(html);
  const nodes = $("body *").toArray();
  const indexOf = new Map<CheerioEl, number>();
  nodes.forEach((el, i) => indexOf.set(el, i));

  const hits: number[] = [];

  const isFaqOrCookieBlock = (el: CheerioEl) => {
    const attrs = `${$(el).attr("id") ?? ""} ${$(el).attr("class") ?? ""} ${$(el).attr("aria-label") ?? ""}`.toLowerCase();
    if (/faq|cookie|consent|accordion/i.test(attrs)) return true;
    const sample = $(el).text().slice(0, 280).toLowerCase();
    return /frequently asked questions|^faq\b|cookie preferences/i.test(sample);
  };

  const consider = (el: CheerioEl) => {
    if (isFaqOrCookieBlock(el)) return;
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (text.length < 12 || text.length > 1_400) return;
    if (/frequently asked questions/i.test(text)) return;
    const hasPrice = /(?:US\$|\$|€|£)\s*\d/.test(text);
    const hasPlan =
      PLAN_CARD_NAME_SIGNAL.test(text) ||
      /\/month|per seat|annual|yearly|monthly/i.test(text);
    if (!hasPrice || !hasPlan) return;
    const idx = indexOf.get(el);
    if (idx !== undefined) hits.push(idx);
    const parent = $(el).parent()[0];
    if (parent) {
      const pIdx = indexOf.get(parent);
      if (pIdx !== undefined) hits.push(pIdx);
    }
  };

  $('section, article, [class*="plan" i], [class*="pricing" i], [class*="tier" i], [data-testid*="plan" i], [data-testid*="pricing" i]').each(
    (_, el) => consider(el),
  );

  if (hits.length === 0) {
    nodes.forEach((el, i) => {
      const text = $(el).text();
      if (text.length > 30 && text.length < 800 && /\$\d/.test(text) && PLAN_CARD_NAME_SIGNAL.test(text)) {
        hits.push(i);
      }
    });
  }

  return [...new Set(hits)];
}

/** Vertical band spanning all detected pricing cards (not a single card). */
export function estimatePricingVerticalBand(html: string): PricingRegionMeta {
  const $ = cheerio.load(html);
  const nodes = $("body *").toArray();
  const hits = collectPricingCardNodeIndices(html);

  let pricingHeadingIdx = -1;
  nodes.forEach((el, i) => {
    const t = $(el).text().trim();
    if (t.length < 80 && /^pricing$/i.test(t)) pricingHeadingIdx = i;
  });

  if (hits.length === 0 && pricingHeadingIdx < 0) {
    return {
      method: "unavailable",
      limitation: "Could not locate a pricing section in captured HTML for targeted crop.",
    };
  }

  const indices = [...hits, ...(pricingHeadingIdx >= 0 ? [pricingHeadingIdx] : [])];
  const minIdx = Math.min(...indices);
  const maxIdx = Math.max(...indices);
  const n = Math.max(1, nodes.length);

  let yStart = Math.max(0, minIdx / n - 0.06);
  let yEnd = Math.min(1, maxIdx / n + 0.14);

  const minSpan = hits.length > 1 ? 0.28 : 0.22;
  if (yEnd - yStart < minSpan) {
    const mid = (yStart + yEnd) / 2;
    yStart = Math.max(0, mid - minSpan / 2);
    yEnd = Math.min(1, mid + minSpan / 2);
  }

  return { method: "dom_fraction", yStart, yEnd };
}

export async function cropPricingPresentationScreenshot(opts: {
  fullScreenshotPath: string;
  displayOutPath: string;
  html: string;
  competitorId: string;
  paddingPx?: number;
  finalUrl?: string;
  overlayOutPath?: string;
}): Promise<PricingRegionMeta> {
  const { cropPricingPresentationFromCapture } = await import(
    "@/src/collectors/pricing-crop-layout"
  );
  return cropPricingPresentationFromCapture(opts);
}

export function sanitizeHtmlForModelInput(html: string, maxChars = 56_000): string {
  const richBlocks = buildRichEvidenceBlocks(html);
  const blocksBlob = formatRichBlocksForModel(richBlocks);
  const $ = cheerio.load(html);
  $("script, style, noscript, nav, footer, iframe").remove();
  $('[class*="cookie" i], [id*="cookie" i]').remove();
  const slim = $.html().replace(/\s+/g, " ").slice(0, 24_000);
  return [
    "--- EVIDENCE BLOCKS (plain text + PRICE_MARKERS + HTML snippets; strikethrough => compare-at) ---",
    blocksBlob,
    "",
    "--- CAPTURED HTML (trimmed) ---",
    slim,
  ]
    .join("\n")
    .slice(0, maxChars);
}

export function extractEvidenceBlocks(html: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const b of buildRichEvidenceBlocks(html)) {
    map.set(
      b.id,
      `${b.plainText} PRICE_MARKERS:${b.priceAnnotations}`.replace(/\s+/g, " ").trim(),
    );
  }
  return map;
}