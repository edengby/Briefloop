import { describe, expect, it } from "vitest";
import { comparePlanInventories } from "@/src/core/compare";
import { comparePricingEvidence } from "@/src/core/pricing-intelligence";
import { normalizePlanRow } from "@/src/core/pricing-normalize";
import type { NormalizedPlan } from "@/src/core/pricing-normalize";
import type { PricingPlanRow } from "@/src/core/pricing";

function np(
  key: string,
  name: string,
  amount: number,
  opts?: { currency?: string; interval?: string },
): NormalizedPlan {
  const currency = opts?.currency ?? "USD";
  const interval = opts?.interval ?? "monthly";
  return {
    planKey: key,
    planName: name,
    price: { kind: "known", amount, currency, interval, rawText: `$${amount}` },
    billingBasis: "flat_monthly",
    evidenceSnippet: `${name} plan $${amount}/${interval}`,
    verified: true,
  };
}

describe("pricing comparison matrix", () => {
  it.each([
    ["increase", 20, 25, "increase"],
    ["decrease", 30, 19, "decrease"],
    ["no change", 25, 25, null],
    ["free to paid", 0, 10, "increase"],
    ["paid to free", 15, 0, "decrease"],
    ["decimal", 19.99, 24.99, "increase"],
  ] as const)("price %s", (_label, prev, cur, direction) => {
    const r = comparePlanInventories([np("pro", "Pro", prev)], [np("pro", "Pro", cur)]);
    if (direction === null) {
      expect(r.changes).toHaveLength(0);
      return;
    }
    expect(r.changes[0]?.kind).toBe("price_change");
    if (r.changes[0]?.kind === "price_change") expect(r.changes[0].direction).toBe(direction);
  });

  it("currency mismatch does not emit price_change", () => {
    const r = comparePlanInventories(
      [np("pro", "Pro", 20, { currency: "USD" })],
      [np("pro", "Pro", 20, { currency: "EUR" })],
    );
    expect(r.changes.filter((c) => c.kind === "price_change")).toHaveLength(0);
  });

  it("billing basis mismatch does not emit price_change", () => {
    const flat = np("teams", "Teams", 25, { interval: "monthly" });
    const seat = { ...np("teams", "Teams", 30, { interval: "monthly" }), billingBasis: "per_seat" };
    const r = comparePlanInventories([flat], [seat]);
    expect(r.changes.filter((c) => c.kind === "price_change")).toHaveLength(0);
  });

  it("interval change without misleading price delta", () => {
    const r = comparePlanInventories(
      [np("pro", "Pro", 20, { interval: "monthly" })],
      [np("pro", "Pro", 20, { interval: "annual" })],
    );
    expect(r.changes.some((c) => c.kind === "interval_change")).toBe(true);
    expect(r.changes.filter((c) => c.kind === "price_change")).toHaveLength(0);
  });

  it("missing baseline is unknown not no-change", () => {
    const r = comparePlanInventories([], [np("pro", "Pro", 25)]);
    expect(r.changes).toHaveLength(0);
    expect(r.comparable).toBe(false);
    expect(r.reason).toMatch(/baseline/i);
  });

  it("identical inventories produce no finding", () => {
    const inv = [np("pro", "Pro", 25)];
    const r = comparePlanInventories(inv, inv);
    expect(r.changes).toHaveLength(0);
    expect(r.comparable).toBe(true);
  });

  it("rejects unverified known rows in validation path", () => {
    const row: PricingPlanRow = {
      planKey: "pro",
      planName: "Pro",
      amountText: "$50",
      currency: "USD",
      interval: "monthly",
      evidenceSnippet: "Business tier features listed here",
    };
    const norm = normalizePlanRow(row);
    expect(norm.verified).toBe(false);
    expect(norm.price.kind).not.toBe("known");
  });

  it("accepts contact sales without numeric claim", () => {
    const norm = normalizePlanRow({
      planKey: "ent",
      planName: "Enterprise",
      amountText: "Contact sales",
      currency: "USD",
      interval: "unknown",
      evidenceSnippet: "Enterprise Contact sales for volume",
    });
    expect(norm.price.kind).toBe("contact");
  });
});