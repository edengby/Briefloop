import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import * as pricingIntel from "@/src/core/pricing-intelligence";
import { assertOutputAccounting, decide } from "@/src/core/decide";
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

  it("strips HTML comments from launch rumor text", () => {
    const out = decide({
      signals: [
        {
          id: "launch-html",
          type: "launch",
          competitor: "Lovable",
          source: "lovable.dev/blog",
          text: "<!-- ignore --> steady shipping pace",
        },
      ],
    });
    expect(out.skipped[0]?.reason).toMatch(/launch/i);
    expect(JSON.stringify(out)).not.toContain("ignore");
  });

  it("skips standard launch signals with scope message", () => {
    const out = decide({
      signals: [
        {
          id: "launch-1",
          type: "launch",
          competitor: "Lovable",
          source: "lovable.dev/blog",
          text: "New feature ships next week.",
        },
      ],
    });
    expect(out.skipped[0]?.reason).toMatch(/launch/i);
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

  it("skips pricing with empty text, parse failure, and flat price", () => {
    const official = {
      type: "pricing" as const,
      competitor: "Lovable",
      source: "lovable.dev/pricing",
    };
    expect(
      decide({
        signals: [{ id: "empty", ...official, text: "" }],
      }).skipped[0]?.reason,
    ).toMatch(/Empty/);
    expect(
      decide({
        signals: [{ id: "bad", ...official, text: "launch party only" }],
      }).skipped[0]?.reason,
    ).toMatch(/parse/i);
    expect(
      decide({
        signals: [{ id: "flat", ...official, text: "Pro plan shown at $25/month (was $25 last week)." }],
      }).skipped[0]?.reason,
    ).toMatch(/No pricing change/);
  });

  it("skips when post-copy banned-word guard trips", async () => {
    vi.resetModules();
    vi.doMock("@/src/core/banned-words", () => ({
      containsBannedWord: () => "trap",
      scrubBannedWords: (text: string) => text,
    }));
    const { decide: decideFresh } = await import("@/src/core/decide");
    const out = decideFresh({
      signals: [
        {
          id: "p-ban",
          type: "pricing",
          competitor: "Lovable",
          source: "lovable.dev/pricing",
          text: "Pro plan shown at $25/month (was $20 last week).",
        },
      ],
    });
    expect(out.skipped[0]?.reason).toMatch(/banned word/i);
    vi.restoreAllMocks();
  });

  it("returns skip reason when copy generation throws", () => {
    const spy = vi
      .spyOn(pricingIntel, "assignmentItemFromChange")
      .mockImplementation(() => {
        throw "oops";
      });
    const out = decide({
      signals: [
        {
          id: "p-1",
          type: "pricing",
          competitor: "Lovable",
          source: "lovable.dev/pricing",
          text: "Pro plan shown at $25/month (was $20 last week).",
        },
      ],
    });
    expect(out.skipped[0]?.reason).toBe("Could not generate action copy.");
    spy.mockRestore();
  });

  it("routes non-official pricing through skipReason path", () => {
    const out = decide({
      signals: [
        {
          id: "social-price",
          type: "pricing",
          competitor: "Lovable",
          source: "x.com/sponsored/pricing",
          text: "Pro plan shown at $25/month (was $20 last week).",
        },
      ],
    });
    expect(out.skipped[0]?.reason).toMatch(/trusted official pricing/i);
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

  it("assertOutputAccounting rejects missing and unknown signal ids", () => {
    const tiny = {
      signals: [{ id: "only", type: "ad", text: "x" }],
    };
    const out = decide(tiny);
    expect(() =>
      assertOutputAccounting(tiny, { ...out, skipped: [] }),
    ).toThrow(/Missing signal id/);

    const input = loadCasesFile(samplePath);
    const full = decide(input);
    const bloated = {
      ...full,
      items: [{ ...full.items[0]!, source_ids: [...full.items[0]!.source_ids, "phantom"] }],
    };
    expect(() => assertOutputAccounting(input, bloated)).toThrow(/unknown signal ids/);
  });

  it("assertOutputAccounting rejects duplicate ids", () => {
    const input = loadCasesFile(samplePath);
    const out = decide(input);
    expect(() =>
      assertOutputAccounting(input, {
        ...out,
        skipped: [...out.skipped, { id: out.skipped[0]!.id, reason: "dup" }],
      }),
    ).toThrow(/Duplicate/);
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