import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  collectPricingCardNodeIndices,
  cropPricingPresentationScreenshot,
  estimatePricingVerticalBand,
} from "@/src/collectors/pricing-region";
import sharp from "sharp";
import os from "node:os";

describe("pricing region union crop", () => {
  it("spans multiple card indices on archived Lovable pricing HTML", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/lovable-pricing-genuine.html"),
      "utf8",
    );
    const hits = collectPricingCardNodeIndices(html);
    expect(hits.length).toBeGreaterThan(2);
    const band = estimatePricingVerticalBand(html);
    expect(band.yStart).toBeDefined();
    expect(band.yEnd).toBeDefined();
    expect(band.yEnd! - band.yStart!).toBeGreaterThan(0.2);
  });

  it("spans multiple card indices on archived Bolt pricing HTML", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/bolt-pricing-genuine.html"),
      "utf8",
    );
    const hits = collectPricingCardNodeIndices(html);
    expect(hits.length).toBeGreaterThan(1);
    const band = estimatePricingVerticalBand(html);
    expect(band.yEnd! - band.yStart!).toBeGreaterThan(0.18);
  });

  it("crop keeps full page width and substantial height (not a single narrow card)", async () => {
    const cases = [
      { html: "lovable-pricing-genuine.html", png: "lovable-pricing-full.png" },
      { html: "bolt-pricing-genuine.html", png: "bolt-pricing-full.png" },
    ] as const;
    const root = path.join(process.cwd(), "fixtures/regression");
    const out = path.join(os.tmpdir(), `briefloop-crop-${Date.now()}.png`);
    for (const c of cases) {
      const html = fs.readFileSync(path.join(root, c.html), "utf8");
      const full = path.join(root, c.png);
      await cropPricingPresentationScreenshot({
        fullScreenshotPath: full,
        displayOutPath: out,
        html,
        competitorId: c.html.startsWith("lovable") ? "lovable" : "bolt",
      });
      const meta = await sharp(out).metadata();
      expect(meta.width).toBeGreaterThanOrEqual(1200);
      expect(meta.height).toBeGreaterThan(700);
    }
  });
});