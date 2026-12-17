import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import {
  parseCommercialOfferSignal,
  parsePromotionClosureAmounts,
} from "@/src/core/signal-commercial";
import fs from "node:fs";
import path from "node:path";

describe("promotion closure (FIX-13)", () => {
  it("binds regular-first closure amounts", () => {
    const text =
      "Pro regular price is $25/month. The $15/month temporary offer ended on December 10, 2026. No change to the list price.";
    const parsed = parsePromotionClosureAmounts(text);
    expect(parsed.regularPrice).toBe(25);
    expect(parsed.promotionalPrice).toBe(15);
    const offer = parseCommercialOfferSignal(text);
    expect(offer?.ended).toBe(true);
    expect(offer?.promotionalPrice).toBe(15);
    expect(offer?.regularPrice).toBe(25);
    expect(offer?.discountPercentExact).toBe(40);
    expect(offer?.expiresOn).toBe("2026-12-10");
  });

  it("binds promo-first closure amounts", () => {
    const text =
      "The $15/month temporary offer ended on December 10, 2026. Pro regular price is $25/month.";
    const parsed = parsePromotionClosureAmounts(text);
    expect(parsed.promotionalPrice).toBe(15);
    expect(parsed.regularPrice).toBe(25);
  });

  it("binds offer-at phrasing (Replit Core v3 case 25)", () => {
    const text =
      "The Core temporary offer at $39/month ended on December 3, 2026. The regular price is $48.75/month.";
    const offer = parseCommercialOfferSignal(text);
    expect(offer?.promotionalPrice).toBe(39);
    expect(offer?.regularPrice).toBe(48.75);
    expect(offer?.ended).toBe(true);
  });

  it("case 13 produces one historical item with three source IDs", () => {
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
    const promo = (out.items[0]?.evidence as { promotion?: Record<string, unknown> })?.promotion;
    expect(promo).toMatchObject({
      plan: "Pro",
      promotional_price: 15,
      regular_price: 25,
      discount_percent: 40,
      expires_on: "2026-12-10",
    });
    const action = out.items[0]?.action ?? "";
    expect(action).toMatch(/\$15/);
    expect(action).toMatch(/\$25/);
    expect(action).toMatch(/ended/i);
    expect(action).not.toMatch(/revert messaging after expiry/i);
    expect(action).not.toMatch(/revert messaging after expiry/i);
  });
});