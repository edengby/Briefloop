import { describe, expect, it } from "vitest";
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
});