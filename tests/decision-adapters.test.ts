import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import { parseCasesJson } from "@/src/core/schemas/parse-cases";
import {
  assignmentItemFromChange,
  comparePricingEvidence,
  deckFindingsFromCompare,
  plansFromSuppliedClaim,
  validateExtractedInventory,
} from "@/src/core/pricing-intelligence";
import type { PricingChange } from "@/src/core/compare";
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

  it("assignmentItemFromChange covers non price_change shapes", () => {
    const added: PricingChange = { kind: "plan_added", planName: "Starter" };
    const item = assignmentItemFromChange("sig-1", "Bolt", added, {
      evidenceMode: "live",
      sourceLabel: "bolt.new/pricing",
    });
    expect(item.change_type).toBe("plan_added");
    expect(item.current).toBeUndefined();

    const removed: PricingChange = { kind: "plan_removed", planName: "Legacy" };
    expect(assignmentItemFromChange("sig-2", "Bolt", removed, {
      evidenceMode: "recorded",
      sourceLabel: "bolt.new/pricing",
    }).action).toMatch(/removed/i);

    const interval: PricingChange = {
      kind: "interval_change",
      planKey: "pro",
      planName: "Pro",
      previous: "monthly",
      current: "annual",
    };
    expect(assignmentItemFromChange("sig-3", "Bolt", interval, {
      evidenceMode: "supplied",
      sourceLabel: "bolt.new/pricing",
    }).action).toMatch(/billing-term change/i);
  });

  it("deckFindingsFromCompare maps compare rows to deck findings", () => {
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
    const findings = deckFindingsFromCompare(comparePricingEvidence(baseline, current), {
      competitorId: "lovable",
      competitorName: "Lovable",
      provenance: { evidenceMode: "live", sourceLabel: "lovable.dev/pricing", captureId: "cap-1" },
    });
    expect(findings[0]?.evidenceMode).toBe("live");
    expect(findings[0]?.evidenceCaptureId).toBe("cap-1");
  });

  it("validateExtractedInventory splits verified rows", () => {
    const { verified, rejected } = validateExtractedInventory([
      {
        planKey: "pro",
        planName: "Pro",
        amountText: "$25",
        currency: "USD",
        interval: "monthly",
        evidenceSnippet: "Pro plan $25/month billed monthly",
      },
      {
        planKey: "ghost",
        planName: "Ghost",
        amountText: "$9",
        currency: "USD",
        interval: "monthly",
        evidenceSnippet: "no plan name or price alignment",
      },
    ]);
    expect(verified.length).toBe(1);
    expect(rejected.length).toBe(1);
  });
});