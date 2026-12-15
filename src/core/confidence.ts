import type { CompareResult } from "@/src/core/compare";

/** Deterministic confidence from evidence tier — not model accuracy. */
export function confidenceForSuppliedOfficialPricing(hasPriorInSignal: boolean): number {
  return hasPriorInSignal ? 0.85 : 0.65;
}

export function confidenceForLiveVerifiedChange(compare: CompareResult): number {
  if (!compare.comparable || compare.changes.length === 0) return 0;
  if (compare.reason?.includes("Baseline unavailable")) return 0;
  return 0.95;
}

export function confidenceForReplay(): number {
  return 0.9;
}