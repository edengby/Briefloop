import fs from "node:fs";
import path from "node:path";
import type { Page } from "playwright";
import sharp from "sharp";
import { pricingClipRectInDocument, type PricingClipRect } from "@/src/collectors/pricing-clip-browser";
import { launchCollectBrowser } from "@/src/collectors/playwright-launch";
import { detectPricingRegionViaVision } from "@/src/collectors/pricing-region-vision";
import type { PricingRegionMeta } from "@/src/collectors/pricing-region";

export function stripBriefloopHtmlEnvelope(html: string): string {
  const withoutComment = html.replace(
    /^<!-- briefloop-rendered-text[\s\S]*?-->\s*/i,
    "",
  );
  return withoutComment.trim();
}

export function extractRenderedTextFromCapture(html: string): string {
  const m = html.match(/<!-- briefloop-rendered-text\r?\n([\s\S]*?)\r?\n-->/);
  if (m?.[1]) return m[1].replace(/\s+/g, " ").trim();
  const headText = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return headText.slice(0, 120_000);
}

/** Vertical band from captured rendered text (document order), bounded before FAQ. */
export function estimatePricingVerticalBandFromRenderedText(
  html: string,
): PricingRegionMeta & { textSlice?: string } {
  const text = extractRenderedTextFromCapture(html);
  if (text.length < 80) {
    return {
      method: "unavailable",
      limitation: "No rendered text envelope for pricing band estimation.",
    };
  }
  const norm = text;
  const len = norm.length;
  const faqIdx = norm.search(
    /Frequently asked questions|Everything you need to know about the product and billing/i,
  );
  let pricingIdx = norm.search(
    /Plans\s+Monthly\s+Yearly|Monthly\s+Yearly|Start for free\.\s*Upgrade/i,
  );
  if (pricingIdx < 0) {
    pricingIdx = norm.search(/\$\d[\d,]*\s*\/?\s*month/i);
  }
  if (pricingIdx < 0) {
    return {
      method: "unavailable",
      limitation: "Could not locate pricing section in rendered capture text.",
    };
  }

  let pricingEnd = len;
  if (faqIdx >= 0 && faqIdx > pricingIdx + 120) {
    pricingEnd = faqIdx;
  } else {
    const tail = norm.slice(pricingIdx);
    const afterCards = tail.search(
      /Frequently asked questions|Compare plans|Contact sales|Enterprise custom|Need help choosing|Lovable for campus/i,
    );
    if (afterCards > 350) pricingEnd = pricingIdx + afterCards;
  }

  const padChars = Math.min(200, Math.floor(len * 0.015));
  const start = Math.max(0, pricingIdx - padChars);
  const end = Math.max(start + 80, Math.min(pricingEnd, len));
  let yStart = start / len;
  let yEnd = end / len;
  const minSpan = 0.18;
  if (yEnd - yStart < minSpan) {
    const mid = (yStart + yEnd) / 2;
    yStart = Math.max(0, mid - minSpan / 2);
    yEnd = Math.min(1, mid + minSpan / 2);
  }
  if (faqIdx >= 0 && faqIdx > pricingIdx) {
    const faqFrac = faqIdx / len;
    yEnd = Math.min(yEnd, Math.max(yStart + 0.05, faqFrac - 0.001));
  }

  const textSlice = norm.slice(Math.floor(yStart * len), Math.ceil(yEnd * len));
  return { method: "rendered_text_fraction", yStart, yEnd, textSlice };
}

/** Deck display crop — plan card row only; avoid giant Playwright unions on long pages. */
const MAX_DISPLAY_CROP_HEIGHT_PX = 1_320;
const MAX_DISPLAY_CROP_HEIGHT_FRACTION = 0.38;

function clampCropHeight(imgHeight: number, top: number, height: number): number {
  const maxH = Math.min(
    MAX_DISPLAY_CROP_HEIGHT_PX,
    Math.floor(imgHeight * MAX_DISPLAY_CROP_HEIGHT_FRACTION),
  );
  return Math.min(height, Math.max(280, maxH), imgHeight - top);
}

export function validatePricingBandSemantics(
  html: string,
  yStart: number,
  yEnd: number,
): { ok: boolean; reason?: string } {
  const text = extractRenderedTextFromCapture(html);
  const len = Math.max(1, text.length);
  const slice = text.slice(Math.floor(yStart * len), Math.ceil(yEnd * len));
  if (slice.length < 40) return { ok: false, reason: "band_too_narrow" };
  const hasPrice = /(?:US\$|\$|€|£)\s*\d/.test(slice);
  const hasPlan = /\b(Free|Pro|Business|Enterprise|Teams)\b/i.test(slice);
  if (!hasPrice || !hasPlan) return { ok: false, reason: "missing_plan_or_price" };
  if (/Frequently asked questions/i.test(slice)) {
    return { ok: false, reason: "faq_in_band" };
  }
  const cookieOnly =
    /Accept all|Reject all|cookie/i.test(slice) &&
    !/Monthly|Yearly|\$\d+\s*\/?\s*month/i.test(slice);
  if (cookieOnly) return { ok: false, reason: "cookie_banner_only" };
  return { ok: true };
}

async function loadCaptureInPage(page: Page, html: string, finalUrl?: string): Promise<void> {
  const body = stripBriefloopHtmlEnvelope(html);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.setContent(body, {
    waitUntil: "domcontentloaded",
    timeout: 30_000,
    ...(finalUrl ? { baseURL: finalUrl } : {}),
  });
  await page.waitForTimeout(400);
}

export async function resolvePricingClipWithPlaywright(opts: {
  html: string;
  finalUrl?: string;
}): Promise<{ clip: PricingClipRect; pageHeight: number } | null> {
  const browser = await launchCollectBrowser();
  try {
    const page = await browser.newPage();
    await loadCaptureInPage(page, opts.html, opts.finalUrl);
    const clip = await page.evaluate(pricingClipRectInDocument);
    if (!clip) return null;
    const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    return { clip, pageHeight };
  } finally {
    await browser.close();
  }
}

export async function extractSharpCropFromFullPage(opts: {
  fullScreenshotPath: string;
  displayOutPath: string;
  yStart: number;
  yEnd: number;
  paddingPx?: number;
}): Promise<void> {
  const meta = await sharp(opts.fullScreenshotPath).metadata();
  const width = meta.width ?? 1280;
  const height = meta.height ?? 720;
  const pad = opts.paddingPx ?? 24;
  const top = Math.max(0, Math.floor(opts.yStart * height) - pad);
  const bottom = Math.min(height, Math.ceil(opts.yEnd * height) + pad);
  const cropH = Math.max(360, bottom - top);
  await sharp(opts.fullScreenshotPath)
    .extract({ left: 0, top, width, height: Math.min(cropH, height - top) })
    .toFile(opts.displayOutPath);
}

export async function cropPricingPresentationFromCapture(opts: {
  fullScreenshotPath: string;
  displayOutPath: string;
  html: string;
  competitorId: string;
  finalUrl?: string;
  overlayOutPath?: string;
}): Promise<PricingRegionMeta> {
  if (!fs.existsSync(opts.fullScreenshotPath)) {
    return { method: "unavailable", limitation: "Full screenshot missing for crop." };
  }

  const meta = await sharp(opts.fullScreenshotPath).metadata();
  const imgHeight = meta.height ?? 720;
  const width = meta.width ?? 1280;
  const artifactDir = path.dirname(opts.displayOutPath);

  const vision = await detectPricingRegionViaVision({
    fullScreenshotPath: opts.fullScreenshotPath,
    competitorId: opts.competitorId,
    sourceUrl: opts.finalUrl,
    artifactDir,
  }).catch(() => null);

  if (vision && vision.yStartFraction != null && vision.yEndFraction != null) {
    const yStart = vision.yStartFraction;
    const yEnd = vision.yEndFraction;
    const semantics = validatePricingBandSemantics(opts.html, yStart, yEnd);
    const top = Math.max(0, Math.floor(yStart * imgHeight));
    const height = Math.min(
      imgHeight - top,
      Math.ceil((yEnd - yStart) * imgHeight),
    );
    if (!semantics.ok && artifactDir) {
      fs.writeFileSync(
        path.join(artifactDir, "pricing-region-vision-attempt.json"),
        JSON.stringify(
          {
            at: new Date().toISOString(),
            outcome: "rejected",
            reason: "html_semantics",
            semantics,
            yStart,
            yEnd,
          },
          null,
          2,
        ),
        "utf8",
      );
    }
    const visionConfident =
      vision.visiblePlanNames.length >= 2 && vision.containsPlanCards && vision.excludesFaqCookie;
    const useVisionCrop =
      height >= 250 && (semantics.ok || (visionConfident && yEnd - yStart >= 0.05));

    if (useVisionCrop) {
      const cropH = clampCropHeight(imgHeight, top, height);
      await sharp(opts.fullScreenshotPath)
        .extract({ left: 0, top, width, height: cropH })
        .toFile(opts.displayOutPath);
      if (opts.overlayOutPath) {
        await drawRegionOverlay(opts.fullScreenshotPath, opts.overlayOutPath, top, cropH);
      }
      return {
        ...vision.meta,
        limitation: semantics.ok
          ? vision.meta.limitation
          : "Vision crop used; HTML text band check did not match narrow screenshot region.",
      };
    }
  }

  let layout: { clip: PricingClipRect; pageHeight: number } | null = null;
  try {
    layout = await resolvePricingClipWithPlaywright({
      html: opts.html,
      finalUrl: opts.finalUrl,
    });
  } catch {
    layout = null;
  }

  if (layout) {
    const scale = imgHeight / Math.max(1, layout.pageHeight);
    const top = Math.max(0, Math.floor(layout.clip.y * scale));
    const height = Math.min(
      imgHeight - top,
      Math.ceil(layout.clip.height * scale),
    );
    const yStart = top / imgHeight;
    const yEnd = (top + height) / imgHeight;
    const semantics = validatePricingBandSemantics(opts.html, yStart, yEnd);
    const cropH = clampCropHeight(imgHeight, top, height);
    const playwrightTooTall = height > cropH + 80;
    if (semantics.ok && !playwrightTooTall) {
      await sharp(opts.fullScreenshotPath)
        .extract({ left: 0, top, width: meta.width ?? 1280, height: cropH })
        .toFile(opts.displayOutPath);
      if (opts.overlayOutPath) {
        await drawRegionOverlay(opts.fullScreenshotPath, opts.overlayOutPath, top, cropH);
      }
      return {
        method: "playwright_locator",
        yStart,
        yEnd,
        selector: "pricing-card-union",
      };
    }
  }

  const textBand = estimatePricingVerticalBandFromRenderedText(opts.html);
  if (
    textBand.yStart !== undefined &&
    textBand.yEnd !== undefined &&
    textBand.method !== "unavailable"
  ) {
    const semantics = validatePricingBandSemantics(
      opts.html,
      textBand.yStart,
      textBand.yEnd,
    );
    if (semantics.ok) {
      const top = Math.max(0, Math.floor(textBand.yStart * imgHeight));
      let bandH = Math.ceil((textBand.yEnd - textBand.yStart) * imgHeight);
      bandH = clampCropHeight(imgHeight, top, bandH);
      await sharp(opts.fullScreenshotPath)
        .extract({ left: 0, top, width, height: bandH })
        .toFile(opts.displayOutPath);
      if (opts.overlayOutPath) {
        await drawRegionOverlay(opts.fullScreenshotPath, opts.overlayOutPath, top, bandH);
      }
      return {
        method: "rendered_text_fraction",
        yStart: textBand.yStart,
        yEnd: textBand.yEnd,
      };
    }
  }

  fs.copyFileSync(opts.fullScreenshotPath, opts.displayOutPath);
  return {
    method: "site_fallback",
    limitation:
      "Could not derive a verified pricing-card crop; using full-page screenshot fallback.",
  };
}

async function drawRegionOverlay(
  fullPath: string,
  outPath: string,
  top: number,
  height: number,
): Promise<void> {
  const meta = await sharp(fullPath).metadata();
  const w = meta.width ?? 1280;
  const h = meta.height ?? 720;
  const svg = `<svg width="${w}" height="${h}">
    <rect x="0" y="${top}" width="${w}" height="${height}" fill="none" stroke="rgb(255,80,0)" stroke-width="4"/>
  </svg>`;
  await sharp(fullPath)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .toFile(outPath);
}