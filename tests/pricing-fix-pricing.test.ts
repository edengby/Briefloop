import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import { untrustedPricingSignalReason } from "@/src/core/pricing-evidence-guard";
import { incompatibleBillingSkipReason } from "@/src/core/pricing-billing-compat";
import { parsePricingSignalText } from "@/src/core/pricing-signal";
import { parseCommercialOfferSignal } from "@/src/core/signal-commercial";

const official = (competitor: string, source: string, id: string, text: string, ts?: string) => ({
  id,
  type: "pricing" as const,
  competitor,
  source,
  ts: ts ?? "2026-12-07T08:00:00Z",
  text,
});

describe("FIX-PRICING regression guards", () => {
  it("rejects access-denied cached quotes before parsing", () => {
    const text =
      "Access denied. Verify you are human. Cached text from a different page: Teams plan shown at $99/month (was $40 last week).";
    expect(untrustedPricingSignalReason(text)).toMatch(/Access denied|cached/i);
    const out = decide({
      signals: [official("Replit", "replit.com/pricing", "x", text)],
    });
    expect(out.items).toHaveLength(0);
    expect(out.skipped[0]?.reason).toMatch(/Access denied|cached/i);
  });

  it("preserves cent precision on Business decrease", () => {
    const text = "Business plan shown at $49.95/month (was $52.50/month last week).";
    const claim = parsePricingSignalText(text);
    expect(claim?.previousAmount).toBe(52.5);
    expect(claim?.amount).toBe(49.95);
    const out = decide({
      signals: [official("Lovable", "lovable.dev/pricing", "biz", text)],
    });
    expect(out.items[0]?.previous).toMatchObject({ amount: 52.5 });
    expect(out.items[0]?.current).toMatchObject({ amount: 49.95 });
  });

  it("withholds billing commitment mismatch", () => {
    const text =
      "Pro plan shown at $24/month billed annually (was $29/month billed monthly last week).";
    const claim = parsePricingSignalText(text);
    expect(incompatibleBillingSkipReason(claim!)).toMatch(/commitment|annual|monthly/i);
  });

  it("dedupes duplicate observations at the same instant", () => {
    const out = decide({
      signals: [
        official(
          "Lovable",
          "lovable.dev/pricing",
          "a",
          "Pro plan shown at $29/month (was $25 last week).",
          "2026-12-07T08:30:00Z",
        ),
        official(
          "Lovable",
          "lovable.dev/pricing",
          "b",
          "Pro plan shown at $29/month (was $25 last week).",
          "2026-12-07T10:30:00+02:00",
        ),
      ],
    });
    expect(out.items).toHaveLength(1);
    expect(out.items[0]?.source_ids.sort()).toEqual(["a", "b"]);
  });

  it("conflicts simultaneous Bolt Pro quotes", () => {
    const out = decide({
      signals: [
        official(
          "Bolt",
          "bolt.new/pricing",
          "a",
          "Pro plan shown at $22/month (was $25/month last week).",
          "2026-12-08T10:00:00+02:00",
        ),
        official(
          "Bolt",
          "bolt.new/pricing",
          "b",
          "Pro plan shown at $35/month (was $25/month last week).",
          "2026-12-08T08:00:00Z",
        ),
        official(
          "Lovable",
          "lovable.dev/pricing",
          "c",
          "Business plan shown at $55/month (was $50 last week).",
        ),
      ],
    });
    expect(out.items).toHaveLength(1);
    expect(out.items[0]?.source_ids).toEqual(["c"]);
    expect(out.skipped.map((s) => s.id).sort()).toEqual(["a", "b"]);
  });

  it("parses introductory offers", () => {
    const text =
      "Pro introductory offer for new customers only: $9 for the first month, then renews at $99/month. No campaign end date shown.";
    expect(parseCommercialOfferSignal(text)?.kind).toBe("introductory_offer");
    const out = decide({
      signals: [official("Replit", "replit.com/pricing", "intro", text)],
    });
    expect(out.items).toHaveLength(1);
    expect(out.items[0]?.action).toMatch(/first month/i);
  });
});