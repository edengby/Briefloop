import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import { parseCasesJson } from "@/src/core/schemas/parse-cases";
import {
  comparePricingEvidence,
  plansFromSuppliedClaim,
} from "@/src/core/pricing-intelligence";
import { parsePricingSignalText } from "@/src/core/pricing-signal";

describe("shared decision pipeline", () => {
  it("supplied claim and compare() produce same price change direction", () => {
    const text = "Pro plan shown at $25/month (was $20 last week).";
    const claim = parsePricingSignalText(text)!;
    const { baseline, current } = plansFromSuppliedClaim(claim);
    const cmp = comparePricingEvidence(baseline, current);
    expect(cmp.changes[0]?.kind).toBe("price_change");
    expect((cmp.changes[0] as { direction: string }).direction).toBe("increase");

    const out = decide(
      parseCasesJson({
        signals: [
          {
            id: "t-1",
            type: "pricing",
            competitor: "Lovable",
            source: "lovable.dev/pricing",
            text,
          },
        ],
      }),
      { evidenceMode: "supplied" },
    );
    expect(out.items[0]?.change_type).toBe("price_change");
    expect(out.items[0]?.current).toMatchObject({ amount: 25 });
  });

  it("live-style inventories use same compare function", () => {
    const baseline = [
      {
        planKey: "pro",
        planName: "Pro",
        amountText: "$20",
        currency: "USD",
        interval: "monthly",
        evidenceSnippet: "Pro plan $20/month on official pricing page",
      },
    ];
    const current = [
      {
        planKey: "pro",
        planName: "Pro",
        amountText: "$25",
        currency: "USD",
        interval: "monthly",
        evidenceSnippet: "Pro plan $25/month on official pricing page",
      },
    ];
    const cmp = comparePricingEvidence(baseline, current);
    expect(cmp.changes).toHaveLength(1);
  });
});