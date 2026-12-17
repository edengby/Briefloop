import type { BillingToggleState } from "@/src/pricing-extraction/billing-toggle-state";

const EVIDENCE_BLOCK_STALE =
  /evidence-block|not assigned an evidence-block|missing evidence-block/i;
const YEARLY_CLAIM = /yearly (?:toggle|billing|selected|plan)|annual (?:toggle|billing) selected/i;
const MONTHLY_CLAIM = /monthly (?:toggle|billing|selected)/i;

/** Drop model commentary that contradicts validated plans or observed toggle state. */
export function reconcileCoverageLimitations(opts: {
  limitations: string[];
  verifiedPlanCount: number;
  toggleState: BillingToggleState;
  rejectedReasons: string[];
}): string[] {
  const out: string[] = [];

  for (const raw of opts.limitations) {
    const lim = raw.trim();
    if (!lim) continue;

    if (opts.verifiedPlanCount > 0 && EVIDENCE_BLOCK_STALE.test(lim)) {
      continue;
    }

    if (opts.toggleState === "monthly" && YEARLY_CLAIM.test(lim)) {
      continue;
    }
    if (opts.toggleState === "yearly" && MONTHLY_CLAIM.test(lim)) {
      continue;
    }

    if (out.some((x) => x.toLowerCase() === lim.toLowerCase())) continue;
    out.push(lim);
  }

  if (opts.verifiedPlanCount > 0 && opts.rejectedReasons.length > 0) {
    const sample = [...new Set(opts.rejectedReasons)].slice(0, 2).join("; ");
    out.push(`${opts.rejectedReasons.length} candidate row(s) did not pass evidence validation (${sample}).`);
  }

  if (opts.toggleState === "ambiguous") {
    out.push("Billing toggle state on the pricing page could not be determined from capture.");
  }

  return out;
}