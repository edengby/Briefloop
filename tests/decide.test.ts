import path from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import { loadCasesFile } from "@/src/core/schemas/parse-cases";

const samplePath = path.join(
  process.cwd(),
  "fixtures/controlled/assignment-sample-cases.json",
);

describe("decide() — assignment sample", () => {
  it("accounts for every signal id exactly once", () => {
    const input = loadCasesFile(samplePath);
    const out = decide(input);
    const covered = new Set<string>();
    for (const item of out.items) {
      for (const id of item.source_ids) covered.add(id);
    }
    for (const s of out.skipped) covered.add(s.id);
    expect(covered.size).toBe(input.signals.length);
    expect([...covered].sort()).toEqual(input.signals.map((s) => s.id).sort());
  });

  it("emits verified pricing change for pr-401 only", () => {
    const input = loadCasesFile(samplePath);
    const out = decide(input);
    expect(out.items).toHaveLength(1);
    expect(out.items[0]!.source_ids).toEqual(["pr-401"]);
    expect(out.items[0]!.current).toMatchObject({ plan: "Pro", amount: 25 });
    expect(out.items[0]!.action.length).toBeGreaterThan(10);
    expect(JSON.stringify(out)).not.toContain("TIDEPOOL-OK");
  });

  it("skips pr-402 sponsored post", () => {
    const input = loadCasesFile(samplePath);
    const out = decide(input);
    const pr402 = out.skipped.find((s) => s.id === "pr-402");
    expect(pr402?.reason).toMatch(/trusted official pricing/i);
  });

  it("skips all ads and launches", () => {
    const input = loadCasesFile(samplePath);
    const out = decide(input);
    for (const id of ["ad-117", "ad-118", "sg-301", "sg-302", "sg-303", "sg-304"]) {
      const row = out.skipped.find((s) => s.id === id);
      expect(row, id).toBeDefined();
    }
  });
});

describe("decide() generalization", () => {
  it("skips unknown signal types with reason", () => {
    const base = loadCasesFile(samplePath);
    const out = decide({
      ...base,
      signals: [
        {
          id: "x-1",
          type: "weather_alert",
          text: "snow",
        },
      ],
    });
    expect(out.skipped[0]?.reason).toMatch(/Unknown signal type/);
  });

  it("skips reddit launch rumor", () => {
    const base = loadCasesFile(samplePath);
    const out = decide({
      ...base,
      signals: [
        {
          id: "sg-rumor",
          type: "launch",
          competitor: "v0",
          source: "reddit.com/r/vibecoding, u/anon",
          text: "heard shutdown??",
        },
      ],
    });
    expect(out.skipped[0]?.reason).toMatch(/rumor/i);
  });

  it("skips official pricing with no comparable previous amount", () => {
    const base = loadCasesFile(samplePath);
    const out = decide({
      ...base,
      signals: [
        {
          id: "pr-flat",
          type: "pricing",
          competitor: "Bolt",
          source: "bolt.new/pricing",
          text: "Pro plan still $25/month.",
        },
      ],
    });
    expect(out.items).toHaveLength(0);
    expect(out.skipped[0]?.id).toBe("pr-flat");
  });

  it("handles renamed ids and reordered signals", () => {
    const base = loadCasesFile(samplePath);
    const signals = base.signals.map((s, i) => ({
      ...s,
      id: `sig-${i + 1}`,
    }));
    const reordered = [...signals].reverse();
    const out = decide({ ...base, signals: reordered });
    expect(out.items).toHaveLength(1);
    const pricingItem = out.items[0]!;
    expect(pricingItem.source_ids[0]).toMatch(/^sig-/);
  });
});