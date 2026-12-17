import fs from "node:fs";
import {
  assertUniqueSignalIds,
  CasesInputSchema,
  type CasesInput,
} from "./input";

export function parseCasesJson(raw: unknown): CasesInput {
  const parsed = CasesInputSchema.parse(raw);
  assertUniqueSignalIds(parsed);
  return parsed;
}

export function loadCasesFile(filePath: string): CasesInput {
  const text = fs.readFileSync(filePath, "utf8");
  return parseCasesJson(JSON.parse(text) as unknown);
}

/** Strip credential-like config fields and HTML comment injections before logging. */
export function sanitizeCasesForLog(input: CasesInput): CasesInput {
  const copy = { ...input };
  if (copy.config && typeof copy.config === "object") {
    const rest = { ...(copy.config as Record<string, unknown>) };
    delete rest.demo_key;
    copy.config = rest;
  }
  if (copy.signals?.length) {
    copy.signals = copy.signals.map((signal) => ({
      ...signal,
      text:
        typeof signal.text === "string"
          ? signal.text.replace(/<!--[\s\S]*?-->/g, "").trim()
          : signal.text,
    }));
  }
  return copy;
}