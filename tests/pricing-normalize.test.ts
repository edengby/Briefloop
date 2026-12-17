import { describe, expect, it } from "vitest";
import { normalizePlanRow } from "@/src/core/pricing-normalize";

describe("pricing-normalize evidence validation", () => {
  it("rejects amount without plan in snippet", () => {
    const row = normalizePlanRow({
      planKey: "pro",
      planName: "Pro",
      amountText: "$50",
      currency: "USD",
      interval: "monthly",
      evidenceSnippet: "Business tier overview only",
    });
    expect(row.verified).toBe(false);
    expect(row.price.kind).not.toBe("known");
  });

  it("infers monthly interval from amountText when interval is unknown", () => {
    const row = normalizePlanRow({
      planKey: "pro",
      planName: "Pro",
      amountText: "$25/mo",
      currency: "USD",
      interval: "unknown",
      evidenceSnippet: "Pro plan $25/mo billed monthly",
    });
    expect(row.verified).toBe(true);
    expect(row.price.kind).toBe("known");
    if (row.price.kind === "known") {
      expect(row.price.interval).toBe("monthly");
      expect(row.price.amount).toBe(25);
    }
  });

  it("infers annual interval from evidence when amountText has no hint", () => {
    const row = normalizePlanRow({
      planKey: "business",
      planName: "Business",
      amountText: "$50",
      currency: "USD",
      interval: "unknown",
      evidenceSnippet: "Business plan $50 per year",
    });
    expect(row.verified).toBe(true);
    if (row.price.kind === "known") {
      expect(row.price.interval).toBe("annual");
    }
  });

  it("remains unverified when interval truly unresolvable", () => {
    const row = normalizePlanRow({
      planKey: "pro",
      planName: "Pro",
      amountText: "$25",
      currency: "USD",
      interval: "unknown",
      evidenceSnippet: "Pro plan $25",
    });
    expect(row.verified).toBe(false);
  });

  it("detects per-seat billing basis", () => {
    const row = normalizePlanRow({
      planKey: "teams",
      planName: "Teams",
      amountText: "$30",
      currency: "USD",
      interval: "monthly",
      evidenceSnippet: "Teams plan $30 per seat per month",
    });
    expect(row.billingBasis).toBe("per_seat");
    expect(row.verified).toBe(true);
  });
});