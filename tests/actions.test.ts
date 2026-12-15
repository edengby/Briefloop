import { describe, expect, it } from "vitest";
import { actionForChange, confidenceForChange, whyForChange } from "@/src/core/actions";
import type { PricingChange } from "@/src/core/compare";

describe("actions copy helpers", () => {
  it("uses annual wording for price_change when interval is annual", () => {
    const change: PricingChange = {
      kind: "price_change",
      planName: "Pro",
      planKey: "pro",
      direction: "increase",
      previous: { amount: 200, currency: "USD", interval: "annual" },
      current: { amount: 240, currency: "USD", interval: "annual" },
    };
    expect(actionForChange("Bolt", change)).toMatch(/\/year/);
  });

  it("covers plan_added, plan_removed, and interval_change branches", () => {
    const added: PricingChange = { kind: "plan_added", planKey: "st", planName: "Starter" };
    expect(actionForChange("Replit", added)).toMatch(/new Replit plan/);

    const removed: PricingChange = { kind: "plan_removed", planKey: "old", planName: "Legacy" };
    expect(actionForChange("Bolt", removed)).toMatch(/removed/i);

    const interval: PricingChange = {
      kind: "interval_change",
      planKey: "pro",
      planName: "Pro",
      previous: "monthly",
      current: "annual",
    };
    expect(actionForChange("Lovable", interval)).toMatch(/billing-term change/i);
    expect(
      whyForChange(interval, { sourceLabel: "lovable.dev/pricing", evidenceMode: "live" }),
    ).toMatch(/interval_change/);
  });

  it("confidence tiers for live non price_change", () => {
    const added: PricingChange = { kind: "plan_added", planKey: "st", planName: "Starter" };
    expect(confidenceForChange(added, "live")).toBe(0.85);
  });
});