import type { ParsedPricingClaim } from "@/src/core/pricing-signal";

export const INCOMPATIBLE_INTERVAL_SKIP =
  "The previous price is monthly and the current price is annual. A like-for-like price change cannot be verified.";

const COMMITMENT_CHANGED_SKIP =
  "Monthly equivalent, but the payment commitment changed.";

/** Deterministic guard: verified price_change requires compatible billing dimensions. */
export function incompatibleBillingSkipReason(claim: ParsedPricingClaim): string | null {
  if (claim.previousAmount === null) return null;

  const prevCommit = claim.previousBillingCommitment ?? "unknown";
  const curCommit = claim.currentBillingCommitment ?? claim.billingCommitment ?? "unknown";
  if (prevCommit !== "unknown" && curCommit !== "unknown" && prevCommit !== curCommit) {
    if (prevCommit === "annual" && curCommit === "monthly") {
      return "Switched from annual to monthly billing.";
    }
    if (prevCommit === "monthly" && curCommit === "annual") {
      return "Switched from monthly to annual billing.";
    }
    return COMMITMENT_CHANGED_SKIP;
  }

  const prevInterval = claim.previousInterval ?? claim.interval;
  const curInterval = claim.currentInterval ?? claim.interval;
  if (prevInterval !== curInterval) {
    if (prevInterval === "monthly" && curInterval === "annual") {
      return INCOMPATIBLE_INTERVAL_SKIP;
    }
    if (prevInterval === "annual" && curInterval === "monthly") {
      return "The previous price is annual and the current price is monthly. A like-for-like price change cannot be verified.";
    }
    return `Billing interval changed (${prevInterval} → ${curInterval}). A like-for-like price change cannot be verified.`;
  }

  const prevCur = claim.previousCurrency ?? claim.currency;
  if (prevCur !== claim.currency) {
    return "Currency differs between prior and current prices. A verified price change cannot be classified.";
  }

  const prevBasis = claim.previousBillingBasis ?? "flat";
  const curBasis = claim.currentBillingBasis ?? claim.billingBasis ?? "flat";
  if (prevBasis !== curBasis && (prevBasis === "per_seat" || curBasis === "per_seat")) {
    return "Billing basis differs (e.g. per-seat vs flat). A verified price change cannot be classified.";
  }

  return null;
}

export function hasVerifiedPriceChangeCandidate(claim: ParsedPricingClaim): boolean {
  if (claim.previousAmount === null) return false;
  if (claim.previousAmount === claim.amount) return false;
  return incompatibleBillingSkipReason(claim) === null;
}