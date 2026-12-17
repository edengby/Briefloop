import type { PricingChange } from "@/src/core/compare";
import { containsBannedWord, scrubBannedWords } from "@/src/core/banned-words";

function formatUsd(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

export function actionForChange(
  competitorName: string,
  change: PricingChange,
  banned?: string[],
  billingBasis?: "flat" | "per_seat",
): string {
  let base: string;
  if (change.kind === "price_change") {
    const unit = change.current.interval === "annual" ? "year" : "month";
    const seat =
      billingBasis === "per_seat" ? " per paid seat" : "";
    base = `Update the ${competitorName} battlecard: ${change.planName} is now $${formatUsd(change.current.amount)}/${unit}${seat} (was $${formatUsd(change.previous.amount)}). Brief sales before the next pipeline review.`;
  } else if (change.kind === "plan_added") {
    base = `Review new ${competitorName} plan "${change.planName}" in competitive material before the leadership meeting.`;
  } else if (change.kind === "plan_removed") {
    base = `Confirm whether ${competitorName} removed "${change.planName}" using the captured plan inventory before updating materials.`;
  } else {
    base = `Review ${competitorName} billing-term change for ${change.planName} before external claims.`;
  }
  return scrubBannedWords(base, banned);
}

export function whyForChange(
  change: PricingChange,
  provenance: { sourceLabel: string; evidenceMode: string },
  banned?: string[],
  billingBasis?: "flat" | "per_seat",
): string {
  let base: string;
  if (change.kind === "price_change") {
    const seat = billingBasis === "per_seat" ? " per paid seat" : "";
    base = `${provenance.sourceLabel} (${provenance.evidenceMode}) shows ${change.planName} at $${formatUsd(change.current.amount)}/${change.current.interval}${seat}, compared to $${formatUsd(change.previous.amount)}/${change.previous.interval}${seat} on the selected baseline. Plan and billing interval match.`;
  } else {
    base = `${provenance.sourceLabel} (${provenance.evidenceMode}) indicates a ${change.kind} for ${change.planName} under comparable extraction rules.`;
  }
  const out = scrubBannedWords(base, banned);
  const bad = containsBannedWord(out, banned);
  if (bad) throw new Error(`Banned word ${bad}`);
  return out;
}

export function confidenceForChange(change: PricingChange, evidenceMode: string): number {
  if (evidenceMode === "live") return change.kind === "price_change" ? 0.95 : 0.85;
  if (evidenceMode === "recorded") return 0.9;
  if (evidenceMode === "controlled") return 0.88;
  return 0.85;
}