import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractPricingFromDom } from "@/src/collectors/extract/dom-pricing";
import {
  classifyCapturedPageContent,
  captureFreshnessLabelForContent,
  isVerifiedCompetitorContent,
} from "@/src/core/capture-content";
import { comparePlanInventories } from "@/src/core/compare";
import { normalizePlanRow } from "@/src/core/pricing-normalize";
import { presentationSourceUrl } from "@/lib/source-url";
import { containRect, readPngDimensions } from "@/src/presentation/png-dimensions";

describe("P0 live PPTX review — data integrity", () => {
  it("rejects Lovable Teams plan when pricing cards are Free/Pro/Business/Enterprise only", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/lovable-pricing-live-review.html"),
      "utf8",
    );
    const rows = extractPricingFromDom(html, "lovable");
    expect(rows.find((r) => r.planName.toLowerCase() === "teams")).toBeUndefined();
    expect(rows.find((r) => r.planName === "Pro")?.amountText).toBe("$25");
  });

  it("preserves per-seat billing basis on Bolt Teams", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/bolt-teams-per-seat.html"),
      "utf8",
    );
    const teams = extractPricingFromDom(html, "bolt").find((r) =>
      r.planName.toLowerCase().includes("teams"),
    );
    expect(teams?.amountText).toBe("$30");
    expect(teams?.billingBasis).toBe("per_seat");
    const norm = normalizePlanRow(teams!);
    expect(norm.billingBasis).toBe("per_seat");
  });

  it("does not emit price_change across incompatible billing units", () => {
    const flat = normalizePlanRow({
      planKey: "teams",
      planName: "Teams",
      amountText: "$25",
      currency: "USD",
      interval: "monthly",
      evidenceSnippet: "Teams $25 per month",
      billingBasis: "flat_monthly",
    });
    const seat = normalizePlanRow({
      planKey: "teams",
      planName: "Teams",
      amountText: "$30",
      currency: "USD",
      interval: "monthly",
      evidenceSnippet: "Teams $30 per paid seat",
      billingBasis: "per_seat",
    });
    flat.verified = true;
    seat.verified = true;
    const r = comparePlanInventories([flat], [seat]);
    expect(r.changes.filter((c) => c.kind === "price_change")).toHaveLength(0);
  });

  it("classifies Cloudflare / access denied as non-competitor content", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/cloudflare-home-challenge.html"),
      "utf8",
    );
    const rendered = html.match(/briefloop-rendered-text\n([\s\S]*?)\n/)?.[1] ?? "";
    expect(classifyCapturedPageContent(rendered, html, "https://lovable.dev/?__cf_chl_tk=abc")).toBe(
      "security_challenge",
    );
    expect(isVerifiedCompetitorContent("security_challenge")).toBe(false);
    expect(captureFreshnessLabelForContent("security_challenge", "home")).toMatch(
      /not verified/i,
    );
  });

  it("strips ephemeral Cloudflare query params from presentation links", () => {
    const clean = presentationSourceUrl(
      "https://lovable.dev/",
      "https://lovable.dev/?__cf_chl_tk=longTemporaryToken",
    );
    expect(clean).toBe("https://lovable.dev/");
    expect(clean).not.toContain("__cf_chl");
  });

  it("preserves aspect ratio when placing PNG in slide box", () => {
    const pngPath = path.join(process.cwd(), "e2e/fixtures/screenshots/lovable-pricing.png");
    if (!fs.existsSync(pngPath)) return;
    const dims = readPngDimensions(pngPath)!;
    const fit = containRect(5.4, 3.55, dims.width, dims.height);
    expect(fit.w / fit.h).toBeCloseTo(dims.width / dims.height, 2);
    expect(fit.h).toBeLessThanOrEqual(3.55);
  });
});