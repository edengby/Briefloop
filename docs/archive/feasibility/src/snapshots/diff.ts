import { createHash } from "node:crypto";
import type { ChangeClassification } from "../schemas/decision.js";
import type { PricingPlanRow } from "../schemas/pricing.js";
import { computePercentChange } from "../evidence/auditor.js";

export interface PricingDiffResult {
  classification: ChangeClassification;
  changes: string[];
  cosmeticHints: string[];
}

export function canonicalPricingHash(plans: PricingPlanRow[]): string {
  const normalized = plans
    .map((p) => ({
      planName: p.planName,
      price:
        p.price.kind === "known"
          ? {
              kind: "known",
              amount: p.price.amount,
              currency: p.price.currency,
              interval: p.price.interval,
            }
          : { kind: p.price.kind },
      usageLimits: p.usageLimits ?? null,
    }))
    .sort((a, b) => a.planName.localeCompare(b.planName));
  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex").slice(0, 16);
}

export function diffPricing(
  previous: PricingPlanRow[] | null,
  current: PricingPlanRow[],
): PricingDiffResult {
  if (!previous || previous.length === 0) {
    return { classification: "baseline", changes: ["Initial baseline"], cosmeticHints: [] };
  }

  const prevHash = canonicalPricingHash(previous);
  const curHash = canonicalPricingHash(current);
  if (prevHash === curHash) {
    return {
      classification: "no_relevant_change",
      changes: [],
      cosmeticHints: ["Canonical pricing hash unchanged"],
    };
  }

  const changes: string[] = [];
  const cosmeticHints: string[] = [];
  const prevByName = new Map(previous.map((p) => [p.planName, p]));

  for (const cur of current) {
    const prev = prevByName.get(cur.planName);
    if (!prev) {
      changes.push(`New plan: ${cur.planName}`);
      continue;
    }
    if (prev.price.kind === "known" && cur.price.kind === "known") {
      if (prev.price.amount !== cur.price.amount) {
        const pct = computePercentChange(prev.price.amount, cur.price.amount);
        changes.push(
          `Price change ${cur.planName}: ${prev.price.amount} → ${cur.price.amount} (${pct.toFixed(1)}%)`,
        );
      }
      if (prev.price.interval !== cur.price.interval) {
        changes.push(`Billing interval change ${cur.planName}`);
      }
    }
    if ((prev.usageLimits ?? "") !== (cur.usageLimits ?? "")) {
      changes.push(`Usage limits changed: ${cur.planName}`);
    }
  }

  for (const prev of previous) {
    if (!current.some((c) => c.planName === prev.planName)) {
      changes.push(`Removed plan: ${prev.planName}`);
    }
  }

  if (changes.length === 0) {
    return {
      classification: "cosmetic",
      changes: [],
      cosmeticHints: ["Hash differed but no plan-level pricing field changes detected"],
    };
  }

  return { classification: "meaningful", changes, cosmeticHints };
}