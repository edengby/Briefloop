import type { PricingChange, CompareResult } from "@/src/core/compare";
import { comparePlanInventories } from "@/src/core/compare";
import type { NormalizedPlan } from "@/src/core/pricing-normalize";
import { normalizeInventory, normalizePlanRow } from "@/src/core/pricing-normalize";
import type { PricingPlanRow } from "@/src/core/pricing";
import type { DeckFinding } from "@/src/presentation/slide-model";
import type { AssignmentOutput } from "@/src/core/schemas/output";
import { actionForChange, confidenceForChange, whyForChange } from "@/src/core/actions";
import type { ParsedPricingClaim } from "@/src/core/pricing-signal";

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
  const snippetBase = (plan: string, amount: number) =>
    `${plan} plan $${amount}/month on official pricing page`;
  const baseline: PricingPlanRow[] = [
    {
      planKey: claim.planName.toLowerCase().replace(/\s+/g, "-"),
      planName: claim.planName,
      amountText: `$${claim.previousAmount}`,
      currency: claim.currency,
      interval: claim.interval,
      evidenceSnippet: snippetBase(claim.planName, claim.previousAmount!),
    },
  ];
  const current: PricingPlanRow[] = [
    {
      planKey: baseline[0]!.planKey,
      planName: claim.planName,
      amountText: `$${claim.amount}`,
      currency: claim.currency,
      interval: claim.interval,
      evidenceSnippet: snippetBase(claim.planName, claim.amount),
    },
  ];
  return { baseline, current };
}

export function assignmentItemFromChange(
  signalId: string,
  competitor: string | undefined,
  change: PricingChange,
  provenance: EvidenceProvenance,
  banned?: string[],
): AssignmentOutput["items"][number] {
  const action = actionForChange(competitor ?? "competitor", change, banned);
  const why = whyForChange(change, {
    sourceLabel: provenance.sourceLabel,
    evidenceMode: provenance.evidenceMode,
  }, banned);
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
      ? { plan: change.planName, ...change.previous }
      : undefined,
  current:
    change.kind === "price_change"
      ? { plan: change.planName, ...change.current }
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