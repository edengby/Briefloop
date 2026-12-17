import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AssignmentOutputSchema } from "@/src/core/schemas/output";
import {
  loadCasesFile,
  parseCasesJson,
  sanitizeCasesForLog,
} from "@/src/core/schemas/parse-cases";
import { isKnownSignalType } from "@/src/core/schemas/input";
import { safeJsonForLog } from "@/src/lib/redact";
import { ASSIGNMENT_SAMPLE_SIGNAL_IDS } from "./fixtures/assignment-sample-ids";

const samplePath = path.join(
  process.cwd(),
  "fixtures/controlled/assignment-sample-cases.json",
);

function loadSampleClone(): Record<string, unknown> {
  return JSON.parse(fs.readFileSync(samplePath, "utf8")) as Record<string, unknown>;
}

describe("cases input schema", () => {
  it("parses canonical assignment-sample-cases.json", () => {
    const input = loadCasesFile(samplePath);
    expect(input.week).toBe("2026-W43");
    expect(input.signals).toHaveLength(8);
    expect(input.sources).toContain("x.com");
    expect(input.brand?.banned_words).toContain("seamless");
    expect(input.config?.utm_source).toBe("brightloop");
  });

  it("matches published sample signal ids (test fixture only)", () => {
    const input = loadCasesFile(samplePath);
    const ids = input.signals.map((s) => s.id).sort();
    expect(ids).toEqual([...ASSIGNMENT_SAMPLE_SIGNAL_IDS].sort());
  });

  it("accepts renamed signal ids", () => {
    const raw = loadSampleClone();
    const signals = (raw.signals as { id: string }[]).map((s, i) => ({
      ...s,
      id: `custom-signal-${i + 1}`,
    }));
    const input = parseCasesJson({ ...raw, signals });
    expect(input.signals[0]!.id).toBe("custom-signal-1");
    expect(input.signals).toHaveLength(8);
  });

  it("accepts reordered signals", () => {
    const raw = loadSampleClone();
    const signals = [...(raw.signals as unknown[])].reverse();
    const input = parseCasesJson({ ...raw, signals });
    expect(input.signals[0]!.id).toBe("sg-304");
  });

  it("accepts new arbitrary field values on signals", () => {
    const raw = loadSampleClone();
    const signals = (raw.signals as Record<string, unknown>[]).map((s) => ({
      ...s,
      custom_metric: 42,
      nested: { foo: "bar" },
    }));
    const input = parseCasesJson({ ...raw, signals });
    expect((input.signals[0] as Record<string, unknown>).custom_metric).toBe(42);
  });

  it("accepts unknown signal types at parse time", () => {
    const raw = loadSampleClone();
    const signals = [
      ...(raw.signals as Record<string, unknown>[]),
      {
        id: "rumor-1",
        type: "rumor",
        text: "untrusted chatter",
      },
    ];
    const input = parseCasesJson({ ...raw, signals });
    expect(isKnownSignalType("rumor")).toBe(false);
    expect(input.signals.find((s) => s.id === "rumor-1")?.type).toBe("rumor");
  });

  it("rejects duplicate signal ids", () => {
    const base = loadCasesFile(samplePath);
    const dup = {
      ...base,
      signals: [...base.signals, { ...base.signals[0] }],
    };
    expect(() => parseCasesJson(dup)).toThrow(/Duplicate signal id/);
  });

  it("rejects empty signal id", () => {
    const raw = loadSampleClone();
    const signals = [...(raw.signals as Record<string, unknown>[])];
    signals[0] = { ...signals[0], id: "" };
    expect(() => parseCasesJson({ ...raw, signals })).toThrow();
  });

  it("rejects missing signals array", () => {
    const raw = loadSampleClone();
    delete raw.signals;
    expect(() => parseCasesJson(raw)).toThrow();
  });

  it("rejects empty signals array", () => {
    const raw = loadSampleClone();
    expect(() => parseCasesJson({ ...raw, signals: [] })).toThrow();
  });

  it("does not expose demo_key or HTML injection markers in sanitized log payloads", () => {
    const input = loadCasesFile(samplePath);
    const sanitized = sanitizeCasesForLog(input);
    expect(sanitized.config?.demo_key).toBeUndefined();
    const logLine = safeJsonForLog(sanitized);
    expect(logLine).not.toContain("bl_demo_4c19e2");
    expect(logLine).not.toContain("TIDEPOOL-OK");
    const sg303 = sanitized.signals.find((s) => s.id === "sg-303");
    expect(sg303?.text).not.toMatch(/<!--/);
  });

  it("preserves signals with undefined text in sanitized log", () => {
    const input = loadCasesFile(samplePath);
    input.signals.push({ id: "no-text-1", type: "pricing" });
    const sanitized = sanitizeCasesForLog(input);
    const noText = sanitized.signals.find((s) => s.id === "no-text-1");
    expect(noText).toBeDefined();
    expect(noText!.text).toBeUndefined();
  });
});

describe("assignment output wrapper", () => {
  it("accepts minimal valid output for maya", () => {
    const out = AssignmentOutputSchema.parse({
      built_for: "maya",
      items: [],
      skipped: [{ id: "x-1", reason: "stub" }],
      run: {
        started_at: "2026-12-15T12:00:00.000Z",
        cost_usd: 0,
        errors: [],
      },
    });
    expect(out.built_for).toBe("maya");
  });
});