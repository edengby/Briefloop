import type { CasesInput, SignalSchema } from "@/src/core/schemas/input";
import { isKnownSignalType } from "@/src/core/schemas/input";
import type { AssignmentOutput } from "@/src/core/schemas/output";
import { assertUniqueSignalIds } from "@/src/core/schemas/input";
import { AssignmentOutputSchema } from "@/src/core/schemas/output";
import { isOfficialPricingSource } from "@/src/core/source-trust";
import { reconcileOfficialPricingSignals } from "@/src/core/pricing-reconcile";
import type { z } from "zod";

type Signal = z.infer<typeof SignalSchema>;

export type DecideContext = {
  evidenceMode: "supplied" | "recorded" | "live";
};

const SCOPE_SKIP_AD =
  "Out of scope for Maya pricing intelligence; ad signals are skipped.";
const SCOPE_SKIP_LAUNCH =
  "Out of scope for Maya pricing intelligence; launch signals are skipped.";

function stripUntrustedInstructions(text: string): string {
  return text.replace(/<!--[\s\S]*?-->/g, "").trim();
}

function skipReasonForSignal(signal: Signal): string {
  const type = signal.type;
  if (!isKnownSignalType(type)) {
    return `Unknown signal type "${type}"; no automated handling.`;
  }
  if (type === "ad") return SCOPE_SKIP_AD;
  if (type === "launch") {
    const text = stripUntrustedInstructions(signal.text ?? "");
    if (/reddit\.com|u\/anon/i.test(signal.source ?? "") || /\?\?/.test(text)) {
      return "Unverified social rumor; not treated as product news.";
    }
    return SCOPE_SKIP_LAUNCH;
  }
  if (type === "pricing") {
    return "Source is not a trusted official pricing page; cannot verify competitor pricing from this channel.";
  }
  return "No actionable pricing intelligence for this signal.";
}

export function decide(
  input: CasesInput,
  ctx: DecideContext = { evidenceMode: "supplied" },
): AssignmentOutput {
  assertUniqueSignalIds(input);
  const started = new Date().toISOString();
  const items: AssignmentOutput["items"] = [];
  const skipped: AssignmentOutput["skipped"] = [];
  const errors: string[] = [];

  const officialPricing = input.signals.filter(
    (s) => s.type === "pricing" && isOfficialPricingSource(s.competitor, s.source),
  );
  const pricingOut = reconcileOfficialPricingSignals(officialPricing, input, ctx);
  items.push(...pricingOut.items);
  skipped.push(...pricingOut.skipped);

  const handled = new Set<string>();
  for (const item of pricingOut.items) {
    for (const sid of item.source_ids) handled.add(sid);
  }
  for (const s of pricingOut.skipped) handled.add(s.id);

  for (const signal of input.signals) {
    if (handled.has(signal.id)) continue;
    skipped.push({ id: signal.id, reason: skipReasonForSignal(signal) });
  }

  const output = AssignmentOutputSchema.parse({
    built_for: "maya",
    items,
    skipped,
    run: {
      started_at: started,
      cost_usd: 0,
      errors,
    },
  });

  assertOutputAccounting(input, output);
  return output;
}

export function assertOutputAccounting(input: CasesInput, output: AssignmentOutput): void {
  const inputIds = input.signals.map((s) => s.id);
  const seen = new Set<string>();
  for (const item of output.items) {
    for (const sid of item.source_ids) {
      if (seen.has(sid)) throw new Error(`Duplicate accounting for signal id: ${sid}`);
      seen.add(sid);
    }
  }
  for (const s of output.skipped) {
    if (seen.has(s.id)) throw new Error(`Duplicate accounting for signal id: ${s.id}`);
    seen.add(s.id);
  }
  for (const id of inputIds) {
    if (!seen.has(id)) throw new Error(`Missing signal id in output: ${id}`);
  }
  if (seen.size !== inputIds.length) {
    throw new Error("Output references unknown signal ids");
  }
}