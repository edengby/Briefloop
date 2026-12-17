import { describe, expect, it } from "vitest";
import { reconcileCoverageLimitations } from "@/src/pricing-extraction/coverage-limitations";

describe("reconcileCoverageLimitations", () => {
  it("drops stale evidence-block warnings when plans validated", () => {
    const out = reconcileCoverageLimitations({
      limitations: [
        "Pricing card content is present in captured HTML but is not assigned an evidence-block ID.",
        "Yearly toggle selected.",
      ],
      verifiedPlanCount: 3,
      toggleState: "monthly",
      rejectedReasons: [],
    });
    expect(out.some((l) => /evidence-block/i.test(l))).toBe(false);
    expect(out.some((l) => /yearly toggle/i.test(l))).toBe(false);
  });
});