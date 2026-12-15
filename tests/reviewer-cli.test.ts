import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { loadCasesFile } from "@/src/core/schemas/parse-cases";

const independentPath = path.join(
  process.cwd(),
  "fixtures/reviewer/independent-cases-v1.json",
);

describe("reviewer CLI (independent inputs — not hidden cases)", () => {
  it("runs npm run run with exit 0 and valid accounting", () => {
    const out = path.join(os.tmpdir(), `briefloop-reviewer-${Date.now()}.json`);
    const r = spawnSync(
      "npm",
      ["run", "run", "--", "--input", independentPath, "--output", out],
      { shell: true, encoding: "utf8" },
    );
    expect(r.status).toBe(0);
    expect(fs.existsSync(out)).toBe(true);
    const input = loadCasesFile(independentPath);
    const result = JSON.parse(fs.readFileSync(out, "utf8")) as {
      built_for: string;
      items: { source_ids: string[]; confidence: number }[];
      skipped: { id: string }[];
    };
    const covered = new Set<string>();
    for (const item of result.items) for (const id of item.source_ids) covered.add(id);
    for (const s of result.skipped) covered.add(s.id);
    expect(covered.size).toBe(input.signals.length);
    expect(result.built_for).toBe("maya");
    for (const item of result.items) {
      expect(item.confidence).toBeGreaterThanOrEqual(0);
      expect(item.confidence).toBeLessThanOrEqual(1);
    }
    fs.unlinkSync(out);
  });

  it("rejects duplicate signal ids at parse time", () => {
    const bad = path.join(os.tmpdir(), "briefloop-dup.json");
    const base = loadCasesFile(independentPath);
    fs.writeFileSync(
      bad,
      JSON.stringify({
        ...base,
        signals: [base.signals[0], { ...base.signals[0] }],
      }),
    );
    expect(() => loadCasesFile(bad)).toThrow();
    fs.unlinkSync(bad);
  });
});