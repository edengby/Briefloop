import { describe, expect, it } from "vitest";
import {
  confidenceForLiveVerifiedChange,
  confidenceForReplay,
  confidenceForSuppliedOfficialPricing,
} from "@/src/core/confidence";

describe("confidence scoring", () => {
  it("returns tiered values for supplied, live, and replay", () => {
    expect(confidenceForSuppliedOfficialPricing(true)).toBe(0.85);
    expect(confidenceForSuppliedOfficialPricing(false)).toBe(0.65);
    expect(confidenceForReplay()).toBe(0.9);
    expect(confidenceForLiveVerifiedChange({ comparable: false, changes: [] })).toBe(0);
    expect(
      confidenceForLiveVerifiedChange({
        comparable: true,
        changes: [],
        reason: "Baseline unavailable",
      }),
    ).toBe(0);
    expect(
      confidenceForLiveVerifiedChange({
        comparable: true,
        changes: [{ kind: "plan_added", planKey: "p", planName: "Pro" }],
      }),
    ).toBe(0.95);
  });
});