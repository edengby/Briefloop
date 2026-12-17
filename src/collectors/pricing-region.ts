import * as cheerio from "cheerio";
import type { Element } from "domhandler";
import fs from "node:fs";
import sharp from "sharp";

export type PricingRegionMeta = {
  method: "playwright_locator" | "dom_fraction" | "site_fallback" | "unavailable";
  selector?: string;
  /** 0–1 vertical span on full-page screenshot */
  yStart?: number;
  yEnd?: number;
  limitation?: string;
};

const SITE_PRICING_SELECTORS: Record<string, string[]> = {
  lovable: ['[class*="pricing"]', "#pricing"],
  replit: ['[data-testid*="pricing"]', '[class*="Pricing"]', "#pricing"],
  bolt: ['[class*="pricing"]', "#pricing-plans", '[class*="Pricing"]'],
};

const GENERIC_SELECTORS = [
  "#pricing",
  '[id*="pricing" i]',
  '[class*="pricing-plan" i]',
  '[class*="price-table" i]',
];

export function detectPricingRegionSelector(html: string, competitorId: string): string | null {
  const $ = cheerio.load(html);
  const candidates = [
    ...(SITE_PRICING_SELECTORS[competitorId] ?? []),
    ...GENERIC_SELECTORS,
  ];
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

  const consider = (el: CheerioEl) => {
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (text.length < 12 || text.length > 4_000) return;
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
}): Promise<PricingRegionMeta> {
  const band = estimatePricingVerticalBand(opts.html);
  if (band.method === "unavailable" || band.yStart === undefined || band.yEnd === undefined) {
    return band;
  }
  if (!fs.existsSync(opts.fullScreenshotPath)) {
    return { method: "unavailable", limitation: "Full screenshot missing for crop." };
  }
  const meta = await sharp(opts.fullScreenshotPath).metadata();
  const width = meta.width ?? 1280;
  const height = meta.height ?? 720;
  const pad = opts.paddingPx ?? 32;
  const top = Math.max(0, Math.floor(band.yStart * height) - pad);
  const bottom = Math.min(height, Math.ceil(band.yEnd * height) + pad);
  const cropH = Math.max(280, bottom - top);
  await sharp(opts.fullScreenshotPath)
    .extract({ left: 0, top, width, height: Math.min(cropH, height - top) })
    .toFile(opts.displayOutPath);
  return { ...band, method: "dom_fraction" };
}

export function sanitizeHtmlForModelInput(html: string, maxChars = 48_000): string {
  const $ = cheerio.load(html);
  $("script, style, noscript, nav, footer, iframe").remove();
  $('[class*="cookie" i], [id*="cookie" i]').remove();
  const blocks: string[] = [];
  let blockId = 0;
  $('section, article, [class*="plan" i], [class*="pricing" i], main > div').each((_, el) => {
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (text.length < 20 || !/(\$|€|£|\d)/.test(text)) return;
    if (!/plan|pricing|tier|seat|month|annual|free|pro|business/i.test(text)) return;
    blockId += 1;
    const id = `evidence-block-${blockId}`;
    $(el).attr("data-briefloop-evidence-id", id);
    blocks.push(`<!-- ${id} -->\n${text.slice(0, 2_400)}`);
  });
  const slim = $.html().replace(/\s+/g, " ").slice(0, maxChars);
  return `${blocks.join("\n\n")}\n\n${slim}`.slice(0, maxChars);
}

export function extractEvidenceBlocks(html: string): Map<string, string> {
  const map = new Map<string, string>();
  const $ = cheerio.load(html);
  $("[data-briefloop-evidence-id]").each((_, el) => {
    const id = $(el).attr("data-briefloop-evidence-id");
    if (!id) return;
    map.set(id, $(el).text().replace(/\s+/g, " ").trim());
  });
  const commentRe = /<!-- (evidence-block-\d+) -->\n([\s\S]*?)(?=\n\n<!-- evidence-block-|\n\n<|$)/g;
  let m: RegExpExecArray | null;
  const blob = html;
  while ((m = commentRe.exec(blob)) !== null) {
    map.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  }
  return map;
}