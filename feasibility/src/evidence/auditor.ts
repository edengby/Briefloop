import type { NumericalClaim } from "../schemas/evidence.js";
import type { PricingPlanRow } from "../schemas/pricing.js";

export interface AuditFailure {
  claimId: string;
  reason: string;
}

export function extractNumericalClaimsFromPlans(
  plans: PricingPlanRow[],
  htmlCorpus: string,
): { claims: NumericalClaim[]; failures: AuditFailure[] } {
  const claims: NumericalClaim[] = [];
  const failures: AuditFailure[] = [];
  const corpus = normalizeCorpus(htmlCorpus);

  for (const plan of plans) {
    if (plan.price.kind !== "known") continue;
    const raw = plan.price.rawText;
    const exact = plan.evidence.exactText;
    const amountStr = String(plan.price.amount);
    if (
      !corpusIncludes(corpus, exact) &&
      !corpusIncludes(corpus, raw) &&
      !corpus.includes(raw.replace(/\s+/g, " ").toLowerCase()) &&
      !corpus.includes(`$${amountStr}`)
    ) {
      failures.push({
        claimId: `${plan.competitorId}-${plan.planName}`,
        reason: "exactText not found in stored HTML corpus",
      });
      continue;
    }
    claims.push({
      id: `${plan.competitorId}-${plan.planName}-${plan.price.amount}`,
      value: plan.price.amount,
      unit: plan.price.currency,
      label: `${plan.planName} ${plan.price.interval}`,
      evidence: [plan.evidence],
    });
  }
  return { claims, failures };
}

export function auditPriceChange(params: {
  previous: PricingPlanRow | undefined;
  current: PricingPlanRow;
  previousHtml: string;
  currentHtml: string;
}): { valid: boolean; reason?: string } {
  if (!params.previous) {
    return { valid: false, reason: "no previous snapshot for comparison" };
  }
  if (params.previous.price.kind !== "known" || params.current.price.kind !== "known") {
    return { valid: false, reason: "non-numeric price on one side" };
  }
  const prevOk =
    corpusIncludes(normalizeCorpus(params.previousHtml), params.previous.evidence.exactText) ||
    corpusIncludes(normalizeCorpus(params.previousHtml), params.previous.price.rawText);
  const curOk =
    corpusIncludes(normalizeCorpus(params.currentHtml), params.current.evidence.exactText) ||
    corpusIncludes(normalizeCorpus(params.currentHtml), params.current.price.rawText);
  if (!prevOk || !curOk) {
    return { valid: false, reason: "evidence missing from stored HTML for one or both periods" };
  }
  return { valid: true };
}

export function computePercentChange(prev: number, cur: number): number {
  if (prev === 0) return cur === 0 ? 0 : 100;
  return ((cur - prev) / prev) * 100;
}

function normalizeCorpus(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function corpusIncludes(corpus: string, fragment: string): boolean {
  const f = fragment.replace(/\s+/g, " ").toLowerCase().slice(0, 120);
  if (f.length < 4) return false;
  return corpus.includes(f.slice(0, 80));
}