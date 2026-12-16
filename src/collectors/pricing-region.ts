import * as cheerio from "cheerio";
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
  bolt: ['[class*="pricing"]', "#pricing-plans", '[class*="plan"]'],
};

const GENERIC_SELECTORS = [
  "#pricing",
  '[id*="pricing" i]',
  '[class*="pricing-plan" i]',
  '[class*="price-table" i]',
  "main",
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
  const bodyText = $("body").text();
  if (/\$\d|€\d|\/month|per seat/i.test(bodyText)) {
    return '[class*="pricing"], [class*="plan"], main';
  }
  return null;
}

/** Estimate vertical band from DOM order (generic fallback when no layout box). */
export function estimatePricingVerticalBand(html: string): PricingRegionMeta {
  const $ = cheerio.load(html);
  const nodes = $("body *").toArray();
  let pricingIdx = -1;
  nodes.forEach((el, i) => {
    const tag = el.tagName?.toLowerCase();
    const cls = $(el).attr("class") ?? "";
    const id = $(el).attr("id") ?? "";
    const text = $(el).text().trim();
    if (text.length > 80) return;
    if (/pricing|plans?|tiers?/i.test(`${id} ${cls} ${text}`) && /h[1-3]|heading|strong/i.test(tag ?? "")) {
      pricingIdx = i;
    }
  });
  if (pricingIdx < 0) {
    for (let i = 0; i < nodes.length; i++) {
      const t = $(nodes[i]!).text();
      if (/\b(Pro|Business|Free|Enterprise)\b/.test(t) && /\$\d/.test(t)) {
        pricingIdx = i;
        break;
      }
    }
  }
  if (pricingIdx < 0) {
    return {
      method: "unavailable",
      limitation: "Could not locate a pricing section in captured HTML for targeted crop.",
    };
  }
  const frac = pricingIdx / Math.max(1, nodes.length);
  const yStart = Math.max(0, frac - 0.08);
  const yEnd = Math.min(1, frac + 0.42);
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
  const pad = opts.paddingPx ?? 24;
  const top = Math.max(0, Math.floor(band.yStart * height) - pad);
  const bottom = Math.min(height, Math.ceil(band.yEnd * height) + pad);
  const cropH = Math.max(200, bottom - top);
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