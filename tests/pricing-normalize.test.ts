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