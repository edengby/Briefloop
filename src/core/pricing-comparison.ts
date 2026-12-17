import type { PricingPlanRow } from "@/src/core/pricing";
import { formatPriceCell as formatPriceFromPlan } from "@/src/core/format-display-price";
import { formatMoneyAmountText, normalizePlanRow } from "@/src/core/pricing-normalize";

export type PricingComparisonChange =
  | "increase"
  | "decrease"
  | "none"
  | "terms_differ"
  | "missing_previous"
  | "unverified";

export type PricingComparisonRow = {
  planKey: string;
  planName: string;
  currentPriceText: string;
  /** Secondary lines under current price (billing note, promotion). */
  currentPriceSublines?: string[];
  previousPriceText: string | null;
  previousPriceSublines?: string[];
  changeLabel: string;
  /** Optional absolute delta when comparable (e.g. "$10"). */
  changeAmountLabel?: string;
  changeDirection: PricingComparisonChange;
  currentCaptureId: string;
  currentObservedAt: string;
  previousCaptureId?: string;
  previousObservedAt?: string;
  currentSourceUrl: string;
  previousSourceUrl?: string;
  evidenceSnippet?: string;
  previousEvidenceSnippet?: string;
  /** Anchored excerpt from Firecrawl/capture text cross-checking this row. */
  currentCaptureCitation?: string;
  previousCaptureCitation?: string;
  currentCollectionEngine?: "firecrawl" | "playwright" | "unknown";
  previousCollectionEngine?: "firecrawl" | "playwright" | "unknown";
  /** Resolved Firecrawl final URL from the capture artifact (when present). */
  currentFirecrawlFinalUrl?: string;
  previousFirecrawlFinalUrl?: string;
  currentCitationLabel?: string;
  previousCitationLabel?: string;
  /** Deep link opening this citation in the briefing viewer. */
  currentEvidenceHref?: string;
  previousEvidenceHref?: string;
  billingUncertainty?: string;
};

export type ComparableDimensions = {
  planKey: string;
  currency: string;
  interval: string;
  billingCommitment: string;
  billingBasis: string;
};

function normalizeInterval(v: string | undefined): string {
  const s = String(v ?? "unknown").toLowerCase();
  if (["month", "monthly", "mo"].includes(s)) return "monthly";
  if (["year", "annual", "yearly", "yr"].includes(s)) return "annual";
  return s;
}

function normalizeCommitment(plan: PricingPlanRow): string {
  if (plan.billingCommitment) return normalizeInterval(plan.billingCommitment);
  return normalizeInterval(plan.interval);
}

function normalizeBasis(plan: PricingPlanRow): string {
  const b = plan.billingBasis ?? "unknown";
  if (b === "per_seat") return "per_seat";
  if (b === "flat_monthly" || b === "flat") return "flat";
  return b;
}

export function comparableDimensions(plan: PricingPlanRow): ComparableDimensions {
  return {
    planKey: plan.planKey,
    currency: (plan.currency ?? "USD").toUpperCase(),
    interval: normalizeInterval(plan.interval),
    billingCommitment: normalizeCommitment(plan),
    billingBasis: normalizeBasis(plan),
  };
}

export function plansAreComparable(a: PricingPlanRow, b: PricingPlanRow): boolean {
  const da = comparableDimensions(a);
  const db = comparableDimensions(b);
  return (
    da.planKey === db.planKey &&
    da.currency === db.currency &&
    da.interval === db.interval &&
    da.billingCommitment === db.billingCommitment &&
    da.billingBasis === db.billingBasis
  );
}

export function formatPriceCell(plan: PricingPlanRow): string {
  return formatPriceFromPlan(plan);
}

export function knownPlanAmount(plan: PricingPlanRow): number | null {
  const norm = normalizePlanRow(plan);
  if (!norm.verified || norm.price.kind !== "known") return null;
  return norm.price.amount;
}

export function computeChangeLabel(
  previous: number,
  current: number,
  termsDiffer: boolean,
): { label: string; direction: PricingComparisonChange; amountLabel?: string } {
  if (termsDiffer) {
    return { label: "Terms differ", direction: "terms_differ" };
  }
  if (previous === current) {
    return { label: "No change", direction: "none" };
  }
  if (previous === 0) {
    return { label: "First observation", direction: "missing_previous" };
  }
  const pct = ((current - previous) / previous) * 100;
  const rounded = Math.round(pct * 10) / 10;
  const delta = Math.abs(current - previous);
  const amountNote =
    delta >= 0.01 ? formatMoneyAmountText(delta) : undefined;
  if (rounded > 0) {
    return {
      label: `↑ ${rounded}%`,
      direction: "increase",
      ...(amountNote ? { amountLabel: amountNote } : {}),
    };
  }
  return {
    label: `↓ ${Math.abs(rounded)}%`,
    direction: "decrease",
    ...(amountNote ? { amountLabel: amountNote } : {}),
  };
}

export function formatChangeForRow(result: ReturnType<typeof computeChangeLabel>): {
  label: string;
  amountLabel?: string;
  direction: PricingComparisonChange;
} {
  const amountLabel = "amountLabel" in result ? result.amountLabel : undefined;
  return { label: result.label, amountLabel, direction: result.direction };
}

export function getComparisonRowsForSlide(slide: {
  comparisonRows?: PricingComparisonRow[];
  plans: PricingPlanRow[];
  captureId: string;
  capturedAt: string;
  sourceUrl: string;
}): PricingComparisonRow[] {
  if (slide.comparisonRows && slide.comparisonRows.length > 0) {
    return slide.comparisonRows;
  }
  return comparisonRowsFromPlansOnly(slide);
}

export function comparisonRowsFromPlansOnly(slide: {
  plans: PricingPlanRow[];
  captureId: string;
  capturedAt: string;
  sourceUrl: string;
}): PricingComparisonRow[] {
  const rows: PricingComparisonRow[] = [];
  for (const plan of slide.plans) {
    if (knownPlanAmount(plan) === null) continue;
    rows.push({
      planKey: plan.planKey,
      planName: plan.planName,
      currentPriceText: formatPriceCell(plan),
      previousPriceText: null,
      changeLabel: "—",
      changeDirection: "missing_previous",
      currentCaptureId: slide.captureId,
      currentObservedAt: slide.capturedAt,
      currentSourceUrl: slide.sourceUrl,
      evidenceSnippet: plan.evidenceSnippet,
    });
  }
  return rows;
}