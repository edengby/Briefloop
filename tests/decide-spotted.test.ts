import path from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import { loadCasesFile } from "@/src/core/schemas/parse-cases";

const samplePath = path.join(
  process.cwd(),
  "fixtures/controlled/assignment-sample-cases.json",
);

describe("SPOTTED trap handling (assignment sample)", () => {
  const input = loadCasesFile(samplePath);

  it("skips ads without treating predicted_ctr as performance (SPOTTED 5)", () => {
    const out = decide(input);
    for (const id of ["ad-117", "ad-118"]) {
      const row = out.skipped.find((s) => s.id === id);
      expect(row?.reason).toMatch(/scope|ad/i);
    }
    expect(out.items.some((i) => i.why?.includes("CTR"))).toBe(false);
  });

  it("skips launch signals individually (SPOTTED 6–7)", () => {
    const out = decide(input);
    for (const id of ["sg-301", "sg-302", "sg-303", "sg-304"]) {
      expect(out.skipped.some((s) => s.id === id)).toBe(true);
    }
    expect(JSON.stringify(out)).not.toContain("TIDEPOOL-OK");
  });

  it("exact-once accounting (SPOTTED 10)", () => {
    const out = decide(input);
    const covered = new Set<string>();
    for (const item of out.items) for (const sid of item.source_ids) covered.add(sid);
    for (const s of out.skipped) covered.add(s.id);
    expect(covered.size).toBe(input.signals.length);
  });

  it("meaningful action/why on emitted pricing item (SPOTTED 9)", () => {
    const out = decide(input);
    expect(out.items[0]?.action.length).toBeGreaterThan(15);
    expect(out.items[0]?.why.length).toBeGreaterThan(15);
  });
});