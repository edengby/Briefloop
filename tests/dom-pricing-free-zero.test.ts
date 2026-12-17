import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  discoverPlanAnchors,
  extractPricingFromDom,
} from "@/src/collectors/extract/dom-pricing";
import { normalizePlanRow } from "@/src/core/pricing-normalize";
import { validateExtractionCandidates } from "@/src/pricing-extraction/validate-candidates";
import type { PricingExtractionResponse } from "@/src/pricing-extraction/schema";

function renderedCommentHtml(body: string, lineEnding: "\n" | "\r\n" = "\n"): string {
  return `<!DOCTYPE html><html><body><!-- briefloop-rendered-text${lineEnding}${body}${lineEnding}--></body></html>`;
}

describe("DOM pricing — zero and free plans", () => {
  it("parses rendered-text comments with CRLF line endings (D-FINAL-02)", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/replit-free-vs-paid.html"),
      "utf8",
    );
    expect(html).toMatch(/briefloop-rendered-text\r\n/);
    const rows = extractPricingFromDom(html, "replit");
    const free = rows.find((r) => r.planName.toLowerCase() === "free");
    const core = rows.find((r) => r.planName.toLowerCase() === "core");
    expect(free?.amountText).toMatch(/\$0/);
    expect(core?.amountText).toMatch(/\$20/);
    expect(free?.amountText).not.toBe(core?.amountText);
  });

  it("binds explicit $0 to the Free tier segment", () => {
    const html = renderedCommentHtml("Free Get started $0 Core $20 per month");
    const free = extractPricingFromDom(html, "replit").find((r) => r.planKey === "free");
    expect(free?.amountText).toBe("$0");
    expect(free?.evidenceSnippet).toMatch(/\$0/);
  });

  it("binds $0/month in a plan segment", () => {
    const html = renderedCommentHtml("Starter $0/month Pro $29/month");
    const starter = extractPricingFromDom(html, "generic").find((r) => r.planKey === "starter");
    expect(starter?.amountText).toBe("$0");
  });

  it("normalizes numeric zero without treating it as missing", () => {
    const normalized = normalizePlanRow({
      planKey: "free",
      planName: "Free",
      amountText: "$0",
      currency: "USD",
      interval: "monthly",
      evidenceSnippet: "Free plan $0 per month",
      billingBasis: "flat_monthly",
    });
    expect(normalized.price.kind).toBe("known");
    if (normalized.price.kind === "known") {
      expect(normalized.price.amount).toBe(0);
    }
  });

  it("keeps a free plan separate from an adjacent paid plan", () => {
    const html = renderedCommentHtml(
      "Free $0 Core $20 per user per month Pro $100 per user per month",
    );
    const rows = extractPricingFromDom(html, "replit");
    expect(rows.map((r) => r.planKey)).toEqual(["free", "core", "pro"]);
    expect(rows[0]?.amountText).toBe("$0");
    expect(rows[1]?.amountText).toBe("$20");
  });

  it("does not invent zero when a tier segment has no price", () => {
    const html = renderedCommentHtml("Free Get started Core $20 per month");
    const rows = extractPricingFromDom(html, "replit");
    expect(rows.find((r) => r.planKey === "free")).toBeUndefined();
    expect(rows.find((r) => r.planKey === "core")?.amountText).toBe("$20");
  });

  it("does not treat plan name alone as a verified zero price", () => {
    const html = renderedCommentHtml("Free included with signup Core $15/month");
    const rows = extractPricingFromDom(html, "replit");
    expect(rows.find((r) => r.planKey === "free")).toBeUndefined();
  });

  it("rejects model zero without free priceType in validator", () => {
    const rendered =
      "Free Get started $0 Core $20 per user per month billed annually Pro $100 per user per month";
    const response: PricingExtractionResponse = {
      extractionStatus: "ok",
      rows: [
        {
          planName: "Free",
          price: 0,
          currency: "USD",
          displayedPriceText: "$0",
          displayInterval: "monthly",
          billingInterval: "monthly",
          billingCommitment: null,
          billingBasis: "flat",
          priceType: "regular",
          evidenceBlockId: "evidence-block-1",
          evidenceText: "Free Get started $0",
        },
      ],
    };
    const v = validateExtractionCandidates({
      html: "<!-- evidence-block-1 --> Free Get started $0",
      renderedText: rendered,
      response,
    });
    expect(v.verifiedPlans).toHaveLength(0);
    expect(v.rejected.some((r) => /zero price without free/i.test(r.reason))).toBe(true);
  });

  it("accepts verified free row when priceType is free and evidence contains $0", () => {
    const rendered =
      "Free Get started $0 Core $20 per user per month billed annually Pro $100 per user per month";
    const response: PricingExtractionResponse = {
      extractionStatus: "ok",
      rows: [
        {
          planName: "Free",
          price: 0,
          currency: "USD",
          displayedPriceText: "$0/month",
          displayInterval: "monthly",
          billingInterval: "monthly",
          billingCommitment: "monthly",
          billingBasis: "flat",
          priceType: "free",
          evidenceBlockId: "evidence-block-1",
          evidenceText: "Free Get started $0 per month",
        },
      ],
    };
    const v = validateExtractionCandidates({
      html: "<!-- evidence-block-1 --> Free Get started $0 per month",
      renderedText: rendered,
      response,
    });
    expect(v.verifiedPlans).toHaveLength(1);
    expect(v.verifiedPlans[0]?.amountText).toMatch(/\$0/);
  });

  it("discovers Free as a heading anchor in rendered text", () => {
    const anchors = discoverPlanAnchors("Free Get started $0 Core $20 per month");
    expect(anchors[0]?.planName).toBe("Free");
    expect(anchors[1]?.planName).toBe("Core");
  });
});