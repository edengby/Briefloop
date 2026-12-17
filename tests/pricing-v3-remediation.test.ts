import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import { SAME_PLAN_PROMO_CONFLICT_REASON } from "@/src/core/pricing-reconcile";
import {
  parseCommercialOfferSignal,
  parsePromotionClosureAmounts,
} from "@/src/core/signal-commercial";

const official = (
  competitor: string,
  source: string,
  id: string,
  text: string,
  ts?: string,
) => ({
  id,
  type: "pricing" as const,
  competitor,
  source,
  ts: ts ?? "2026-12-07T08:00:00Z",
  text,
});

const v3Case = (name: string) =>
  path.join(process.cwd(), "tmp-pricing-qa-v3", "cases", name);

function expectPromotionItem(out: ReturnType<typeof decide>, signalId: string) {
  const item = out.items.find((x) => x.source_ids.includes(signalId));
  expect(item).toBeDefined();
  return item!;
}

describe("pricing QA v3 remediation", () => {
  it("conflicts promotional amounts at the same normalized instant", () => {
    const out = decide({
      signals: [
        official(
          "Bolt",
          "bolt.new/pricing",
          "a",
          "Temporary promotion: Pro $16/month until December 4, 2026. Regular price $40/month.",
          "2026-12-02T07:00:00+02:00",
        ),
        official(
          "Bolt",
          "bolt.new/pricing",
          "b",
          "Temporary promotion: Pro $24/month until December 4, 2026. Regular price $40/month.",
          "2026-12-02T05:00:00Z",
        ),
        official(
          "Lovable",
          "lovable.dev/pricing",
          "c",
          "Business plan shown at $56/month (was $58/month last week).",
          "2026-12-02T07:00:00+02:00",
        ),
      ],
    });
    expect(out.items).toHaveLength(1);
    expect(out.items[0]?.source_ids).toEqual(["c"]);
    expect(out.items[0]?.current).toMatchObject({ amount: 56 });
    const reasons = out.skipped.map((s) => s.reason);
    expect(out.skipped.map((s) => s.id).sort()).toEqual(["a", "b"]);
    expect(reasons.every((r) => r === SAME_PLAN_PROMO_CONFLICT_REASON)).toBe(true);
  });

  it("treats equivalent timestamps across time zones as one instant for conflicts", () => {
    const out = decide({
      signals: [
        official(
          "Bolt",
          "bolt.new/pricing",
          "x",
          "Temporary promotion: Pro $10/month until December 4, 2026. Regular price $40/month.",
          "2026-12-02T07:00:00+02:00",
        ),
        official(
          "Bolt",
          "bolt.new/pricing",
          "y",
          "Temporary promotion: Pro $12/month until December 4, 2026. Regular price $40/month.",
          "2026-12-02T05:00:00Z",
        ),
      ],
    });
    expect(out.items).toHaveLength(0);
    expect(out.skipped).toHaveLength(2);
  });

  it("conflicts repeated promo amounts in one campaign across the week", () => {
    const out = decide({
      signals: [
        official(
          "Bolt",
          "bolt.new/pricing",
          "d1",
          "Temporary promotion: Pro $18/month until December 4, 2026. Regular price $40/month.",
          "2026-12-01T08:00:00Z",
        ),
        official(
          "Bolt",
          "bolt.new/pricing",
          "d2",
          "Temporary promotion: Pro $22/month until December 4, 2026. Regular price $40/month.",
          "2026-12-03T08:00:00Z",
        ),
      ],
    });
    expect(out.items).toHaveLength(0);
    expect(out.skipped.map((s) => s.id).sort()).toEqual(["d1", "d2"]);
  });

  it("keeps two legitimate campaigns for the same plan apart", () => {
    const out = decide({
      signals: [
        official(
          "Replit",
          "replit.com/pricing",
          "c1",
          "Temporary promotion: Core $30/month until December 1, 2026. Regular price $50/month.",
          "2026-12-01T08:00:00Z",
        ),
        official(
          "Replit",
          "replit.com/pricing",
          "c2",
          "Temporary promotion: Core $35/month until December 10, 2026. Regular price $50/month.",
          "2026-12-05T08:00:00Z",
        ),
      ],
    });
    expect(out.items).toHaveLength(2);
    expect(out.items.every((i) => i.source_ids.length === 1)).toBe(true);
  });

  const regularFirst =
    "Core regular price is $48.75/month. The $39/month temporary offer ended on December 3, 2026. No change to the list price.";
  const promoFirst =
    "The Core temporary offer at $39/month ended on December 3, 2026. The regular price is $48.75/month. No change to the list price.";

  it("binds regular-price-first closure wording", () => {
    const offer = parseCommercialOfferSignal(regularFirst);
    expect(offer?.promotionalPrice).toBe(39);
    expect(offer?.regularPrice).toBe(48.75);
    expect(offer?.discountPercentExact).toBe(20);
    expect(offer?.expiresOn).toBe("2026-12-03");
  });

  it("binds promotional-price-first closure wording", () => {
    const parsed = parsePromotionClosureAmounts(promoFirst);
    expect(parsed.promotionalPrice).toBe(39);
    expect(parsed.regularPrice).toBe(48.75);
    const offer = parseCommercialOfferSignal(promoFirst);
    expect(offer?.promotionalPrice).toBe(39);
    expect(offer?.regularPrice).toBe(48.75);
  });

  it("produces equivalent decisions for reversed closure order (24 vs 25)", () => {
    const regOut = decide({
      signals: [official("Replit", "replit.com/pricing", "s-639b1f34a", regularFirst)],
    });
    const promoOut = decide({
      signals: [official("Replit", "replit.com/pricing", "s-639b1f34a", promoFirst)],
    });
    for (const out of [regOut, promoOut]) {
      expect(out.items).toHaveLength(1);
      expect(out.skipped).toHaveLength(0);
      const promo = (out.items[0]?.evidence as { promotion?: Record<string, unknown> })
        ?.promotion;
      expect(promo).toMatchObject({
        plan: "Core",
        promotional_price: 39,
        regular_price: 48.75,
        discount_percent: 20,
        expires_on: "2026-12-03",
      });
    }
    expect(regOut.items[0]?.action).toMatch(/\$39/);
    expect(promoOut.items[0]?.action).toMatch(/\$48\.75/);
    expect(regOut.items[0]?.action).toMatch(/ended/i);
    expect(promoOut.items[0]?.action).toMatch(/ended/i);
  });

  it("records unknown promotional amount without inventing a price", () => {
    const text =
      "Core regular price is $54/month. A temporary offer ended on December 2, 2026. Promotional amount was not captured. No change to the list price.";
    const offer = parseCommercialOfferSignal(text);
    expect(offer?.promotionalAmountUnknown).toBe(true);
    expect(offer?.promotionalPrice).toBeUndefined();
    expect(offer?.regularPrice).toBe(54);

    const out = decide({
      signals: [official("Replit", "replit.com/pricing", "s-8232721e2", text)],
    });
    const item = expectPromotionItem(out, "s-8232721e2");
    expect(item.action).toMatch(/temporary promotion ended on December 2/i);
    expect(item.action).toMatch(/\$54\/month/);
    expect(item.action).toMatch(/could not be verified/i);
    expect(item.action).not.toMatch(/promotional price promotion/i);
    const promo = (item.evidence as { promotion?: Record<string, unknown> })?.promotion;
    expect(promo?.promotional_price).toBeUndefined();
    expect(promo?.regular_price).toBe(54);
  });

  it("preserves case 13 weekly promotion history fix", () => {
    const inputPath = path.join(
      process.cwd(),
      "tmp-pricing-qa-v2",
      "original",
      "extra",
      "13-promotion-week.json",
    );
    if (!fs.existsSync(inputPath)) return;
    const input = JSON.parse(fs.readFileSync(inputPath, "utf8"));
    const out = decide(input, { evidenceMode: "supplied" });
    expect(out.items).toHaveLength(1);
    expect(out.items[0]?.source_ids.sort()).toEqual(["pr-252", "pr-620", "pr-850"]);
  });

  it("runs v3 fixtures 24, 25, 31, 33 when present", () => {
    for (const file of [
      "24-regular-first.json",
      "25-promo-first.json",
      "31-unknown-deal.json",
      "33-conflicting-offers.json",
    ]) {
      const p = v3Case(file);
      if (!fs.existsSync(p)) continue;
      const input = JSON.parse(fs.readFileSync(p, "utf8"));
      const out = decide(input, { evidenceMode: "supplied" });
      expect(out.items.length + out.skipped.length).toBeGreaterThan(0);
      const ids = new Set(input.signals.map((s: { id: string }) => s.id));
      const accounted = new Set([
        ...out.items.flatMap((i) => i.source_ids),
        ...out.skipped.map((s) => s.id),
      ]);
      expect(accounted.size).toBe(ids.size);
    }
  });
});