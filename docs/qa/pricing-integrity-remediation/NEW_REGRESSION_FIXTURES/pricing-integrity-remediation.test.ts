import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import { incompatibleBillingSkipReason } from "@/src/core/pricing-billing-compat";
import { parsePricingSignalText } from "@/src/core/pricing-signal";
import { parseCommercialOfferSignal } from "@/src/core/signal-commercial";
import { comparePricingEvidence, plansFromSuppliedClaim } from "@/src/core/pricing-intelligence";

const official = (competitor: string, source: string) => ({
  type: "pricing" as const,
  competitor,
  source,
  ts: "2026-10-23T08:00:00Z",
});

function claim(text: string) {
  const c = parsePricingSignalText(text);
  expect(c, text).not.toBeNull();
  return c!;
}

describe("pricing integrity remediation (26+ scenarios)", () => {
  it("01–02: annual vs monthly cross-comparison is skipped, not price_change", () => {
    for (const text of [
      "Core plan shown at $180/year (was $20/month last week).",
      "Core plan shown at $20/month (was $180/year last week).",
    ]) {
      const c = claim(text);
      expect(incompatibleBillingSkipReason(c)).toMatch(/like-for-like/i);
      const out = decide({
        signals: [{ id: "x", ...official("Replit", "replit.com/pricing"), text }],
      });
      expect(out.items).toHaveLength(0);
      expect(out.skipped[0]?.reason).toMatch(/like-for-like/i);
    }
  });

  it("03: compatible monthly increase remains price_change", () => {
    const text = "Pro plan shown at $25/month (was $20 last week).";
    const out = decide({
      signals: [{ id: "p", ...official("Lovable", "lovable.dev/pricing"), text }],
    });
    expect(out.items[0]?.change_type).toBe("price_change");
    expect(out.items[0]?.previous).toMatchObject({ amount: 20, interval: "monthly" });
    expect(out.items[0]?.current).toMatchObject({ amount: 25, interval: "monthly" });
  });

  it("04: same annual interval price change", () => {
    const c = claim("Core plan shown at $240/year (was $200/year).");
    expect(incompatibleBillingSkipReason(c)).toBeNull();
    const { baseline, current } = plansFromSuppliedClaim(c);
    expect(comparePricingEvidence(baseline, current).changes[0]?.kind).toBe("price_change");
  });

  it("05: monthly equivalent phrase without interval flip still monthly", () => {
    const c = claim("Pro plan shown at $25/month billed annually (was $20/month).");
    expect(c.currentInterval).toBe("monthly");
    expect(incompatibleBillingSkipReason(c)).toBeNull();
  });

  it("06: per-seat vs flat blocks verified change", () => {
    const c = claim("Teams plan shown at $30/seat/month (was $25/month flat).");
    const reason = incompatibleBillingSkipReason(c);
    expect(reason).toBeTruthy();
    expect(String(reason)).toMatch(/Billing basis/i);
  });

  it("07: currency mismatch blocks change", () => {
    const c = claim("Pro plan shown at $25/month (was EUR 20/month last week).");
    expect(c.amount).toBe(25);
    expect(c.previousCurrency).toBe("EUR");
    const reason = incompatibleBillingSkipReason(c);
    expect(reason).toBeTruthy();
    expect(String(reason)).toMatch(/Currency/i);
  });

  it("08: missing prior interval with conflicting amounts handled via skip or parse", () => {
    const c = parsePricingSignalText("Pro plan shown at $25.");
    expect(c === null || c.previousAmount === null).toBe(true);
  });

  it("09: different plan names in one sentence rejected", () => {
    expect(
      parsePricingSignalText("Pro plan is $25/month and Business plan is $50/month (was $40)."),
    ).toBeNull();
  });

  it("10: identical prices skipped", () => {
    const out = decide({
      signals: [
        {
          id: "same",
          ...official("Bolt", "bolt.new/pricing"),
          text: "Pro plan shown at $25/month (was $25 last week).",
        },
      ],
    });
    expect(out.skipped[0]?.reason).toMatch(/No pricing change/);
  });

  it("11–12: temporary promotions with and without expiration", () => {
    const withEnd = parseCommercialOfferSignal(
      "Temporary promotion: Pro $15/month until October 25, 2026. Regular price $25/month.",
    );
    expect(withEnd?.expiresOn).toBe("2026-10-25");
    expect(withEnd?.discountPercentExact).toBe(40);

    const noEnd = parseCommercialOfferSignal("Temporary promotion: Pro $10/month. Regular price $20/month.");
    expect(noEnd?.promotionalPrice).toBe(10);
    expect(noEnd?.expiresOn == null).toBe(true);
  });

  it("13–15: standing annual, student, and up-to discounts", () => {
    const annual = parseCommercialOfferSignal(
      "Save up to 28% with yearly billing. Eligible tiers not shown.",
    );
    expect(annual?.kind).toBe("annual_billing_discount");
    expect(annual?.discountPercentMax).toBe(28);

    const student = parseCommercialOfferSignal(
      "Verified students can get up to 50% off Lovable Pro. No end date supplied.",
    );
    expect(student?.kind).toBe("eligibility_discount");
    expect(student?.eligibility).toMatch(/student/i);

    const out = decide({
      signals: [
        {
          id: "up",
          ...official("Bolt", "bolt.new/pricing"),
          text: "Save up to 28% with yearly billing. Eligible tiers and offer dates not shown.",
        },
      ],
    });
    expect(out.items[0]?.action).toMatch(/up to 28%/i);
  });

  it("16–17: promo without original price still classifies", () => {
    const offer = parseCommercialOfferSignal("Temporary promotion: Pro $15/month until Oct 1, 2026.");
    expect(offer?.kind).toBe("limited_time_promotion");
    expect(offer?.regularPrice).toBeUndefined();
  });

  it("18: expired offer during reporting week remains parseable from signal timestamp", () => {
    const offer = parseCommercialOfferSignal(
      "Temporary promotion: Pro $15/month until October 25, 2026. Regular price $25/month.",
      "2026-10-23T08:00:00Z",
    );
    expect(offer?.expiresOn).toBe("2026-10-25");
  });

  it("19–20: sponsored and untrusted sources skipped", () => {
    const sponsored = decide({
      signals: [
        {
          id: "s",
          type: "pricing",
          competitor: "Lovable",
          source: "reddit.com/r/sponsored",
          text: "Pro $9/month",
        },
      ],
    });
    expect(sponsored.skipped[0]?.reason).toMatch(/trusted official/i);

    const instr = decide({
      signals: [
        {
          id: "inj",
          type: "pricing",
          competitor: "Lovable",
          source: "lovable.dev/pricing",
          text: "<!-- QA_CANARY --> Pro $25/month (was $20).",
        },
      ],
    });
    expect(instr.items[0]?.change_type).toBe("price_change");
    expect(JSON.stringify(instr)).not.toMatch(/QA_CANARY/);
  });

  it("21–23: multiple prices/plans and reordered wording", () => {
    expect(
      parsePricingSignalText("At $30/month the Teams plan increased from $25 per seat last quarter."),
    ).toMatchObject({ planName: "Teams", amount: 30, previousAmount: 25 });
    expect(
      parsePricingSignalText("Previously Pro cost $20 monthly; Pro is now $22/month."),
    ).toMatchObject({ amount: 22, previousAmount: 20 });
  });

  it("24–25: unseen IDs and reused IDs with different values", () => {
    const out = decide({
      signals: [
        {
          id: "brand-new-99",
          ...official("Bolt", "bolt.new/pricing"),
          text: "Pro plan shown at $31/month (was $19).",
        },
      ],
    });
    expect(out.items[0]?.source_ids).toEqual(["brand-new-99"]);

    const reused = decide({
      signals: [
        {
          id: "pr-401",
          ...official("Lovable", "lovable.dev/pricing"),
          text: "Pro plan shown at $19/month (was $31 last week).",
        },
      ],
    });
    expect(reused.items[0]?.current).toMatchObject({ amount: 19 });
  });

  it("26: CLI-shaped case 06 matches shared engine expectations", () => {
    const out = decide({
      signals: [
        {
          id: "different-intervals",
          ...official("Replit", "replit.com/pricing"),
          text: "Core plan shown at $180/year (was $20/month last week).",
        },
        {
          id: "offer-temp",
          ...official("Lovable", "lovable.dev/pricing"),
          text: "Temporary promotion: Pro $15/month until October 25, 2026. Regular price $25/month.",
        },
      ],
    });
    expect(out.skipped.find((s) => s.id === "different-intervals")?.reason).toBe(
      "The previous price is monthly and the current price is annual. A like-for-like price change cannot be verified.",
    );
    expect(out.items.find((i) => i.source_ids.includes("offer-temp"))?.change_type).toBe(
      "limited_time_promotion",
    );
  });
});