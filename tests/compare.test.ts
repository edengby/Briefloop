import { describe, expect, it } from "vitest";
import { comparePlanInventories } from "@/src/core/compare";
import type { NormalizedPlan } from "@/src/core/pricing-normalize";

function plan(
  key: string,
  name: string,
  amount: number,
  interval = "monthly",
): NormalizedPlan {
  return {
    planKey: key,
    planName: name,
    price: { kind: "known", amount, currency: "USD", interval, rawText: `$${amount}` },
    billingBasis: "flat_monthly",
    evidenceSnippet: `${name} plan $${amount}/mo`,
    verified: true,
  };
}

describe("comparePlanInventories", () => {
  it("detects price increase", () => {
    const r = comparePlanInventories([plan("pro", "Pro", 20)], [plan("pro", "Pro", 25)]);
    expect(r.changes).toHaveLength(1);
    expect(r.changes[0]?.kind).toBe("price_change");
  });

  it("no change on identical inventories", () => {
    const inv = [plan("pro", "Pro", 25)];
    const r = comparePlanInventories(inv, inv);
    expect(r.changes).toHaveLength(0);
    expect(r.comparable).toBe(true);
  });

  it("baseline missing is not comparable change", () => {
    const r = comparePlanInventories([], [plan("pro", "Pro", 25)]);
    expect(r.changes).toHaveLength(0);
    expect(r.comparable).toBe(false);
  });
});