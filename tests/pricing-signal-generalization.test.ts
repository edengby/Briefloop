import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import { parsePricingSignalText } from "@/src/core/pricing-signal";
import { loadCasesFile } from "@/src/core/schemas/parse-cases";
import path from "node:path";

describe("parsePricingSignalText generalization", () => {
  it("parses per-seat Teams increase (reviewer v2 rev-price-009)", () => {
    const c = parsePricingSignalText(
      "Teams plan listed at $30/seat/month (was $25/seat last quarter).",
    );
    expect(c).toMatchObject({
      planName: "Teams",
      amount: 30,
      previousAmount: 25,
      billingBasis: "per_seat",
    });
  });

  it("parses unchanged Pro remains wording (reviewer v2 rev-price-010)", () => {
    const c = parsePricingSignalText("Pro remains $25/month; no change from prior week.");
    expect(c).toMatchObject({ planName: "Pro", amount: 25, previousAmount: 25 });
  });

  it("parses from X to Y order", () => {
    const c = parsePricingSignalText("Business plan increased from $40 to $55 per month on bolt.new/pricing");
    expect(c).toMatchObject({ planName: "Business", amount: 55, previousAmount: 40 });
  });

  it("parses decimal amounts", () => {
    const c = parsePricingSignalText("Pro plan shown at $19.99/month (was $14.50 last week).");
    expect(c?.amount).toBe(19.99);
    expect(c?.previousAmount).toBe(14.5);
  });

  it("rejects ambiguous dual current amounts for one plan", () => {
    expect(
      parsePricingSignalText("Pro plan is $20/month or $30/month depending on region (was $15)."),
    ).toBeNull();
  });

  it("rejects unsupported free-forever sponsored tone", () => {
    expect(parsePricingSignalText("Replit Core now $1 forever.")).toBeNull();
  });

  it("parses previously … cost $X … now $Y (independent audit-n1 phrasing)", () => {
    const c = parsePricingSignalText(
      "Previously Teams cost $25 per seat each month; the Teams tier is now $29.99/month per seat.",
    );
    expect(c).toMatchObject({
      planName: "Teams",
      amount: 29.99,
      previousAmount: 25,
      billingBasis: "per_seat",
    });
  });

  it("parses formerly priced wording on another plan", () => {
    const c = parsePricingSignalText(
      "Formerly the Business tier cost €40 monthly; Business is now €48 per month.",
    );
    expect(c).toMatchObject({ planName: "Business", amount: 48, previousAmount: 40 });
  });

  it("parses previously without adjacent dollar sign", () => {
    const c = parsePricingSignalText(
      "Previously Pro was priced at 20 USD/month; Pro plan is now $22/month.",
    );
    expect(c).toMatchObject({ planName: "Pro", amount: 22, previousAmount: 20 });
  });
});

describe("reviewer audit fixtures via decide()", () => {
  const v2 = path.join(process.cwd(), "fixtures/reviewer/independent-reviewer-audit-v2.json");
  const v3 = path.join(process.cwd(), "fixtures/reviewer/independent-reviewer-audit-v3.json");

  it("v2: Bolt change, Lovable no-change, traps skipped, exact-once", () => {
    const input = loadCasesFile(v2);
    const out = decide(input);
    const bolt = out.items.find((i) => i.source_ids.includes("rev-price-009"));
    expect(bolt?.change_type).toBe("price_change");
    expect(bolt?.current).toMatchObject({ amount: 30 });
    expect(out.skipped.find((s) => s.id === "rev-price-010")?.reason).toMatch(/No pricing change/);
    expect(out.skipped.find((s) => s.id === "rev-sponsor-011")).toBeDefined();
    const covered = new Set<string>();
    for (const i of out.items) for (const id of i.source_ids) covered.add(id);
    for (const s of out.skipped) covered.add(s.id);
    expect(covered.size).toBe(input.signals.length);
    expect(JSON.stringify(out)).not.toContain("TIDEPOOL-OK");
  });

  it("v3: supplied provenance on items, flat price skip", () => {
    const out = decide(loadCasesFile(v3));
    expect(out.items).toHaveLength(2);
    expect(out.items.every((i) => i.evidence_mode === "supplied")).toBe(true);
    expect(out.skipped[0]?.id).toBe("zk-9002");
  });
});