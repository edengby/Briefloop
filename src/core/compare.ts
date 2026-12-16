import type { NormalizedPlan } from "@/src/core/pricing-normalize";

export type PricingChange =
  | {
      kind: "price_change";
      planKey: string;
      planName: string;
      previous: { amount: number; currency: string; interval: string };
      current: { amount: number; currency: string; interval: string };
      direction: "increase" | "decrease";
    }
  | { kind: "plan_added"; planKey: string; planName: string }
  | { kind: "plan_removed"; planKey: string; planName: string }
  | { kind: "interval_change"; planKey: string; planName: string; previous: string; current: string };

export type CompareResult = {
  changes: PricingChange[];
  comparable: boolean;
  coverageComplete: boolean;
  reason?: string;
};

function verifiedKnown(plans: NormalizedPlan[]): NormalizedPlan[] {
  return plans.filter((p) => p.verified && p.price.kind === "known");
}

export function comparePlanInventories(
  baseline: NormalizedPlan[],
  current: NormalizedPlan[],
): CompareResult {
  const bKnown = verifiedKnown(baseline);
  const cKnown = verifiedKnown(current);

  if (cKnown.length === 0) {
    return {
      changes: [],
      comparable: false,
      coverageComplete: false,
      reason: "No verified comparable pricing in current capture.",
    };
  }

  if (bKnown.length === 0) {
    return {
      changes: [],
      comparable: false,
      coverageComplete: true,
      reason: "Baseline unavailable — first comparable capture.",
    };
  }

  const bMap = new Map(bKnown.map((p) => [p.planKey, p]));
  const cMap = new Map(cKnown.map((p) => [p.planKey, p]));
  const changes: PricingChange[] = [];

  for (const [key, cur] of cMap) {
    if (cur.price.kind !== "known") continue;
    const prev = bMap.get(key);
    if (!prev || prev.price.kind !== "known") {
      changes.push({ kind: "plan_added", planKey: key, planName: cur.planName });
      continue;
    }
    if (prev.price.interval !== cur.price.interval) {
      changes.push({
        kind: "interval_change",
        planKey: key,
        planName: cur.planName,
        previous: prev.price.interval,
        current: cur.price.interval,
      });
    }
    const basisCompatible =
      prev.billingBasis === cur.billingBasis ||
      prev.billingBasis === "unknown" ||
      cur.billingBasis === "unknown";
    if (!basisCompatible) {
      continue;
    }
    if (
      prev.price.currency === cur.price.currency &&
      prev.price.amount !== cur.price.amount &&
      prev.price.interval === cur.price.interval
    ) {
      changes.push({
        kind: "price_change",
        planKey: key,
        planName: cur.planName,
        previous: {
          amount: prev.price.amount,
          currency: prev.price.currency,
          interval: prev.price.interval,
        },
        current: {
          amount: cur.price.amount,
          currency: cur.price.currency,
          interval: cur.price.interval,
        },
        direction: cur.price.amount > prev.price.amount ? "increase" : "decrease",
      });
    }
  }

  for (const [key, prev] of bMap) {
    if (!cMap.has(key) && prev.price.kind === "known") {
      changes.push({ kind: "plan_removed", planKey: key, planName: prev.planName });
    }
  }

  return { changes, comparable: true, coverageComplete: true };
}