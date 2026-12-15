import type { CasesInput, SignalSchema } from "@/src/core/schemas/input";
import { isKnownSignalType } from "@/src/core/schemas/input";
import type { AssignmentOutput } from "@/src/core/schemas/output";
import { assertUniqueSignalIds } from "@/src/core/schemas/input";
import { AssignmentOutputSchema } from "@/src/core/schemas/output";
import { containsBannedWord, scrubBannedWords } from "@/src/core/banned-words";
import { parsePricingSignalText } from "@/src/core/pricing-signal";
import { isOfficialPricingSource } from "@/src/core/source-trust";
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

function pricingItemFromSignal(
  signal: Signal,
  input: CasesInput,
): { item: AssignmentOutput["items"][number] } | { skip: string } {
  const text = stripUntrustedInstructions(signal.text ?? "");
  if (!text) return { skip: "Empty pricing signal text." };

  if (!isOfficialPricingSource(signal.competitor, signal.source)) {
    return {
      skip:
        "Source is not a trusted official pricing page; cannot verify competitor pricing from this channel.",
    };
  }

  const claim = parsePricingSignalText(text);
  if (!claim) {
    return { skip: "Could not parse plan, price, and billing context from signal text." };
  }

  if (claim.previousAmount === null) {
    return {
      skip: "No comparable prior price in signal; cannot verify a pricing change.",
    };
  }

  if (claim.previousAmount === claim.amount) {
    return { skip: "No pricing change between prior and current amounts in signal." };
  }

  const banned = input.brand?.banned_words;
  const actionBase = `Update the ${signal.competitor ?? "competitor"} battlecard: ${claim.planName} is now $${claim.amount}/${claim.interval === "annual" ? "year" : "month"}. Brief sales on the move before the next pipeline review.`;
  const whyBase = `Official pricing-page signal (${signal.source}) states ${claim.planName} at $${claim.amount}/${claim.interval === "annual" ? "year" : "month"}, up from $${claim.previousAmount}. Comparable plan and billing interval are explicit in the supplied evidence.`;

  const action = scrubBannedWords(actionBase, banned);
  const why = scrubBannedWords(whyBase, banned);
  const bad = containsBannedWord(`${action} ${why}`, banned);
  if (bad) {
    return { skip: `Generated copy would include banned word "${bad}".` };
  }

  const confidence = 0.85;

  return {
    item: {
      id: `pricing-${signal.id}`,
      source_ids: [signal.id],
      confidence,
      action,
      why,
      competitor: signal.competitor,
      change_type: "price_increase",
      previous: {
        plan: claim.planName,
        amount: claim.previousAmount,
        currency: claim.currency,
        interval: claim.interval,
      },
      current: {
        plan: claim.planName,
        amount: claim.amount,
        currency: claim.currency,
        interval: claim.interval,
      },
      evidence: {
        source: signal.source,
        text_excerpt: text.slice(0, 500),
      },
      evidence_mode: "supplied",
    },
  };
}

function skipReasonForSignal(signal: Signal, input: CasesInput): string {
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
    const result = pricingItemFromSignal(signal, input);
    if ("skip" in result) return result.skip;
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

  for (const signal of input.signals) {
    if (signal.type === "pricing" && isOfficialPricingSource(signal.competitor, signal.source)) {
      const result = pricingItemFromSignal(signal, input);
      if ("item" in result) {
        result.item.evidence_mode = ctx.evidenceMode;
        items.push(result.item);
        continue;
      }
      skipped.push({ id: signal.id, reason: result.skip });
      continue;
    }
    skipped.push({ id: signal.id, reason: skipReasonForSignal(signal, input) });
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