import { describe, expect, it } from "vitest";
import type { PricingChange } from "@/src/core/compare";
import { actionForChange, whyForChange } from "@/src/core/actions";

describe("actions", () => {
  it("builds price increase copy", () => {
    const text = actionForChange("Lovable", {
      kind: "price_change",
      planKey: "pro",
      planName: "Pro",
      direction: "increase",
      previous: { amount: 20, currency: "USD", interval: "monthly" },
      current: { amount: 25, currency: "USD", interval: "monthly" },
    });
    expect(text).toMatch(/Pro/);
    expect(text).toMatch(/\$25/);
    const why = whyForChange(
      {
        kind: "price_change",
        planKey: "pro",
        planName: "Pro",
        direction: "increase",
        previous: { amount: 20, currency: "USD", interval: "monthly" },
        current: { amount: 25, currency: "USD", interval: "monthly" },
      },
      { sourceLabel: "lovable.dev/pricing", evidenceMode: "live" },
    );
    expect(why).toMatch(/25/);
  });

  it("covers plan_added and interval change branches", () => {
    const added = actionForChange("Bolt", {
      kind: "plan_added",
      planKey: "teams",
      planName: "Teams",
    });
    expect(added).toMatch(/Teams/);
    const interval = actionForChange("Bolt", {
      kind: "interval_change",
      planKey: "pro",
      planName: "Pro",
      previous: "monthly",
      current: "annual",
    });
    expect(interval).toMatch(/billing-term/);
  });
});