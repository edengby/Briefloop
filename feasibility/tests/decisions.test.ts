import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { loadSignalsFromJson } from "../src/decisions/adapters/from-json-file.js";
import { runDecisionEngine, emptyContext } from "../src/decisions/engine.js";
import { PATHS } from "../src/paths.js";
import type { PricingPlanRow } from "../src/schemas/pricing.js";

describe("decision engine", () => {
  it("accounts for every signal exactly once", () => {
    const signals = loadSignalsFromJson(join(PATHS.tests, "decisions", "sample-signals.json"));
    const plan: PricingPlanRow = {
      competitorId: "lovable",
      planName: "Pro",
      price: { kind: "known", amount: 25, currency: "USD", interval: "monthly", rawText: "$25" },
      sourceUrl: "https://lovable.dev/pricing",
      collectedAt: new Date().toISOString(),
      supportingText: "Pro $25",
      evidence: {
        sourceUrl: "https://lovable.dev/pricing",
        snapshotId: "s1",
        collectedAt: new Date().toISOString(),
        exactText: "Pro $25",
      },
      extractionMethod: "dom",
    };
    const ctx = emptyContext();
    ctx.pricingBySignalId.set("sig-pricing-lovable-001", [plan]);
    ctx.sourceUrlsBySignalId.set("sig-pricing-lovable-001", ["https://lovable.dev/pricing"]);
    ctx.snapshotIdsBySignalId.set("sig-pricing-lovable-001", ["s1"]);
    ctx.pricingBySignalId.set("sig-pricing-replit-001", [plan]);
    ctx.sourceUrlsBySignalId.set("sig-pricing-replit-001", ["https://replit.com/pricing"]);
    ctx.snapshotIdsBySignalId.set("sig-pricing-replit-001", ["s2"]);

    const out = runDecisionEngine(signals, ctx);
    const ids = new Set<string>();
    for (const item of out.items) {
      for (const sid of item.source_ids) {
        expect(ids.has(sid)).toBe(false);
        ids.add(sid);
      }
    }
    for (const s of out.skipped) {
      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);
    }
    expect(ids.size).toBe(signals.length);
    expect(out.skipped.some((s) => s.id === "sig-ad-example-001")).toBe(true);
    expect(out.skipped.some((s) => s.id === "sig-launch-example-001")).toBe(true);
  });
});