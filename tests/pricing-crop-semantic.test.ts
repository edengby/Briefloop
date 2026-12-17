import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import {
  estimatePricingVerticalBandFromRenderedText,
  extractRenderedTextFromCapture,
  validatePricingBandSemantics,
} from "@/src/collectors/pricing-crop-layout";
import { cropPricingPresentationScreenshot } from "@/src/collectors/pricing-region";

const REGRESSION_EXPECTATIONS = {
  lovable: {
    html: "lovable-pricing-genuine.html",
    png: "lovable-pricing-full.png",
    mustMatch: [/2 months free/i, /\$25/, /\bBusiness\b/i, /Monthly\s+Yearly/i],
    mustNotMatch: [/Frequently asked questions/i],
  },
  bolt: {
    html: "bolt-pricing-genuine.html",
    png: "bolt-pricing-full.png",
    mustMatch: [/Save up to 28%/i, /\$25/, /\bTeams\b/i, /Monthly\s+Yearly/i],
    mustNotMatch: [/Frequently asked questions/i],
  },
} as const;

describe("pricing display crop semantics (P0-001)", () => {
  const root = path.join(process.cwd(), "fixtures/regression");

  for (const [id, spec] of Object.entries(REGRESSION_EXPECTATIONS)) {
    it(`${id}: rendered-text band excludes FAQ and includes plan prices`, () => {
      const html = fs.readFileSync(path.join(root, spec.html), "utf8");
      const band = estimatePricingVerticalBandFromRenderedText(html);
      expect(band.yStart).toBeDefined();
      expect(band.yEnd).toBeDefined();
      const semantics = validatePricingBandSemantics(html, band.yStart!, band.yEnd!);
      expect(semantics.ok, semantics.reason).toBe(true);
      const text = extractRenderedTextFromCapture(html);
      const slice = text.slice(
        Math.floor(band.yStart! * text.length),
        Math.ceil(band.yEnd! * text.length),
      );
      for (const re of spec.mustMatch) {
        expect(slice, `missing ${re}`).toMatch(re);
      }
      for (const re of spec.mustNotMatch) {
        expect(slice, `unexpected ${re}`).not.toMatch(re);
      }
    });

    it(`${id}: crop from archived full PNG is not FAQ-only`, async () => {
      const html = fs.readFileSync(path.join(root, spec.html), "utf8");
      const full = path.join(root, spec.png);
      const out = path.join(os.tmpdir(), `briefloop-crop-${id}-${Date.now()}.png`);
      const region = await cropPricingPresentationScreenshot({
        fullScreenshotPath: full,
        displayOutPath: out,
        html,
        competitorId: id,
      });
      expect(region.method).not.toBe("unavailable");
      const meta = await sharp(out).metadata();
      expect(meta.width).toBeGreaterThanOrEqual(1200);
      expect(meta.height).toBeGreaterThan(450);
      const band = estimatePricingVerticalBandFromRenderedText(html);
      if (region.yStart != null && region.yEnd != null) {
        const semantics = validatePricingBandSemantics(html, region.yStart, region.yEnd);
        expect(semantics.ok, semantics.reason).toBe(true);
      } else if (band.yStart != null && band.yEnd != null) {
        const semantics = validatePricingBandSemantics(html, band.yStart, band.yEnd);
        expect(semantics.ok, semantics.reason).toBe(true);
      }
      if (region.method === "site_fallback") {
        expect(meta.height).toBeGreaterThan(2000);
      }
    }, 60_000);
  }
});