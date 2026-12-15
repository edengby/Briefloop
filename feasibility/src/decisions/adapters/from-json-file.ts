import { readFileSync } from "node:fs";
import { SignalSchema, type Signal } from "../../schemas/decision.js";

export function loadSignalsFromJson(path: string): Signal[] {
  const raw = JSON.parse(readFileSync(path, "utf-8")) as { signals?: unknown[] };
  const signals = raw.signals ?? (Array.isArray(raw) ? raw : []);
  if (!Array.isArray(signals)) throw new Error("Invalid signals file");
  return signals.map((s) => SignalSchema.parse(s));
}