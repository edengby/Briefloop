import type { PricingChange, CompareResult } from "@/src/core/compare";
import { comparePlanInventories } from "@/src/core/compare";
import type { NormalizedPlan } from "@/src/core/pricing-normalize";
import { normalizeInventory, normalizePlanRow } from "@/src/core/pricing-normalize";
import type { PricingPlanRow } from "@/src/core/pricing";
import type { DeckFinding } from "@/src/presentation/slide-model";
import type { AssignmentOutput } from "@/src/core/schemas/output";
import { actionForChange, confidenceForChange, whyForChange } from "@/src/core/actions";
import type { ParsedPricingClaim } from "@/src/core/pricing-signal";
import { formatMoneyAmountText } from "@/src/core/pricing-normalize";

export type EvidenceProvenance = {
  evidenceMode: "supplied" | "recorded" | "live" | "controlled";
  sourceLabel: string;
  sourceUrl?: string;
  captureId?: string;
};

export function comparePricingEvidence(
  baselineRows: PricingPlanRow[],
  currentRows: PricingPlanRow[],
): CompareResult {
  return comparePlanInventories(normalizeInventory(baselineRows), normalizeInventory(currentRows));
}

export function deckFindingsFromCompare(
  compare: CompareResult,
  meta: {
    competitorId: string;
    competitorName: string;
    provenance: EvidenceProvenance;
  },
): DeckFinding[] {
  return compare.changes.map((change) => ({
    competitorId: meta.competitorId,
    competitorName: meta.competitorName,
    change,
    evidenceCaptureId: meta.provenance.captureId,
    sourceUrl: meta.provenance.sourceUrl,
    evidenceMode: meta.provenance.evidenceMode,
  }));
}

export function plansFromSuppliedClaim(claim: ParsedPricingClaim): {
  baseline: PricingPlanRow[];
  current: PricingPlanRow[];
} {
  const unit = (interval: string) => (interval === "annual" ? "year" : "month");
  const snippetBase = (plan: string, amount: number, interval: string) =>
    `${plan} plan $${amount}/${unit(interval)} on official pricing page`;
  const prevInterval = claim.previousInterval ?? claim.interval;
  const curInterval = claim.currentInterval ?? claim.interval;
  const baseline: PricingPlanRow[] = [
    {
      planKey: claim.planName.toLowerCase().replace(/\s+/g, "-"),
      planName: claim.planName,
      amountText: formatMoneyAmountText(claim.previousAmount!, claim.previousCurrency ?? claim.currency),
      currency: claim.previousCurrency ?? claim.currency,
      interval: prevInterval,
      evidenceSnippet: snippetBase(claim.planName, claim.previousAmount!, prevInterval),
      billingBasis: claim.previousBillingBasis ?? claim.billingBasis,
    },
  ];
  const current: PricingPlanRow[] = [
    {
      planKey: baseline[0]!.planKey,
      planName: claim.planName,
      amountText: formatMoneyAmountText(claim.amount, claim.currency),
      currency: claim.currency,
      interval: curInterval,
      evidenceSnippet: snippetBase(claim.planName, claim.amount, curInterval),
      billingBasis: claim.currentBillingBasis ?? claim.billingBasis,
    },
  ];
  return { baseline, current };
}

export function priceChangeFromSuppliedClaim(claim: ParsedPricingClaim): PricingChange | null {
  if (claim.previousAmount === null || claim.previousAmount === claim.amount) return null;
  const prevInterval = claim.previousInterval ?? claim.interval;
  const curInterval = claim.currentInterval ?? claim.interval;
  if (prevInterval !== curInterval) return null;
  const prevCur = claim.previousCurrency ?? claim.currency;
  if (prevCur !== claim.currency) return null;

  return {
    kind: "price_change",
    planKey: claim.planName.toLowerCase().replace(/\s+/g, "-"),
    planName: claim.planName,
    previous: {
      amount: claim.previousAmount,
      currency: prevCur,
      interval: prevInterval,
    },
    current: {
      amount: claim.amount,
      currency: claim.currency,
      interval: curInterval,
    },
    direction: claim.amount > claim.previousAmount ? "increase" : "decrease",
  };
}

export function assignmentItemFromChange(
  signalId: string,
  competitor: string | undefined,
  change: PricingChange,
  provenance: EvidenceProvenance,
  banned?: string[],
  claim?: ParsedPricingClaim,
): AssignmentOutput["items"][number] {
  const billingBasis = claim?.currentBillingBasis ?? claim?.billingBasis;
  const action = actionForChange(competitor ?? "competitor", change, banned, billingBasis);
  const why = whyForChange(
    change,
    {
      sourceLabel: provenance.sourceLabel,
      evidenceMode: provenance.evidenceMode,
    },
    banned,
    billingBasis,
  );
  const confidence = confidenceForChange(change, provenance.evidenceMode);
  return {
    id: `pricing-${signalId}`,
    source_ids: [signalId],
    confidence,
    action,
    why,
    competitor,
    change_type: change.kind,
  previous:
    change.kind === "price_change"
      ? {
          plan: change.planName,
          ...change.previous,
          ...(billingBasis === "per_seat" ? { billing_basis: "per_seat" as const } : {}),
        }
      : undefined,
  current:
    change.kind === "price_change"
      ? {
          plan: change.planName,
          ...change.current,
          ...(billingBasis === "per_seat" ? { billing_basis: "per_seat" as const } : {}),
        }
      : undefined,
    evidence: { source: provenance.sourceLabel, mode: provenance.evidenceMode },
    evidence_mode: provenance.evidenceMode,
  };
}

export function validateExtractedInventory(
  rows: PricingPlanRow[],
): { verified: NormalizedPlan[]; rejected: NormalizedPlan[] } {
  const normalized = rows.map((r) => normalizePlanRow(r));
  const verified = normalized.filter((p) => p.verified && p.price.kind === "known");
  const rejected = normalized.filter((p) => !p.verified || p.price.kind !== "known");
  return { verified, rejected };
}