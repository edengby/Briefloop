import { describe, expect, it } from "vitest";
import { extractNumericalClaimsFromPlans, computePercentChange, auditPriceChange } from "../src/evidence/auditor.js";
import type { PricingPlanRow } from "../src/schemas/pricing.js";

const basePlan = (amount: number, text: string): PricingPlanRow => ({
  competitorId: "test",
  planName: "Pro",
  price: {
    kind: "known",
    amount,
    currency: "USD",
    interval: "monthly",
    rawText: `$${amount}/mo`,
  },
  sourceUrl: "https://example.com/pricing",
  collectedAt: new Date().toISOString(),
  supportingText: text,
  evidence: {
    sourceUrl: "https://example.com/pricing",
    snapshotId: "snap-1",
    collectedAt: new Date().toISOString(),
    exactText: text,
  },
  extractionMethod: "dom",
});

describe("evidence auditor", () => {
  it("rejects claims when exact text is absent from HTML corpus", () => {
    const plans = [basePlan(25, "Pro plan $25/mo billed monthly")];
    const { claims, failures } = extractNumericalClaimsFromPlans(plans, "<html> unrelated </html>");
    expect(claims.length).toBe(0);
    expect(failures.length).toBe(1);
  });

  it("accepts claims when exact text is present", () => {
    const plans = [basePlan(25, "Pro plan $25/mo billed monthly")];
    const html = "<html><body>Pro plan $25/mo billed monthly</body></html>";
    const { claims, failures } = extractNumericalClaimsFromPlans(plans, html);
    expect(claims.length).toBe(1);
    expect(failures.length).toBe(0);
  });

  it("computes percent change deterministically", () => {
    expect(computePercentChange(25, 20)).toBe(-20);
  });

  it("requires previous snapshot for price change validation", () => {
    const cur = basePlan(20, "Pro plan $20/mo");
    const r = auditPriceChange({
      previous: undefined,
      current: cur,
      previousHtml: "",
      currentHtml: "Pro plan $20/mo",
    });
    expect(r.valid).toBe(false);
  });
});