import type { PricingPlanRow } from "@/src/core/pricing";
import { extractEvidenceBlocks } from "@/src/collectors/pricing-region";
import { normalizePlanRow } from "@/src/core/pricing-normalize";
import { classifyCapturedPageContent, isVerifiedCompetitorContent } from "@/src/core/capture-content";
import type { PricingExtractionResponse, PricingExtractionRow } from "@/src/pricing-extraction/schema";

export type ValidatedExtraction = {
  verifiedPlans: PricingPlanRow[];
  rejected: { row: PricingExtractionRow; reason: string }[];
  coverageLimitations: string[];
};

function priceInEvidence(price: number, evidence: string): boolean {
  const variants = [
    `$${price}`,
    `$${price.toFixed(2)}`,
    String(price),
    String(Math.round(price)),
  ];
  return variants.some((v) => evidence.includes(v));
}

function planInEvidence(planName: string, evidence: string): boolean {
  const n = planName.toLowerCase();
  const e = evidence.toLowerCase();
  return e.includes(n) && new RegExp(`\\b${n.replace(/[.+]/g, "\\$&")}\\b`).test(e);
}

export function validateExtractionCandidates(opts: {
  html: string;
  renderedText: string;
  response: PricingExtractionResponse;
}): ValidatedExtraction {
  const contentClass = classifyCapturedPageContent(opts.renderedText, opts.html, "");
  const limitations = [...(opts.response.coverageLimitations ?? [])];
  const rejected: ValidatedExtraction["rejected"] = [];
  const verifiedPlans: PricingPlanRow[] = [];

  if (!isVerifiedCompetitorContent(contentClass)) {
    limitations.push("Capture is not verified competitor content — pricing rows rejected.");
    return { verifiedPlans: [], rejected, coverageLimitations: limitations };
  }

  const blocks = extractEvidenceBlocks(opts.html);

  for (const row of opts.response.rows) {
    if (!row.planName || row.price === null || row.price === undefined) {
      rejected.push({ row, reason: "missing plan or price" });
      continue;
    }
    if (row.priceType === "contact") {
      rejected.push({ row, reason: "contact-sales pricing" });
      continue;
    }
    if (row.price === 0 && row.priceType !== "free") {
      rejected.push({ row, reason: "zero price without free plan type" });
      continue;
    }
    let evidence = row.evidenceText ?? "";
    if (row.evidenceBlockId && blocks.has(row.evidenceBlockId)) {
      evidence = blocks.get(row.evidenceBlockId)!;
    }
    if (!evidence || evidence.length < 8) {
      rejected.push({ row, reason: "missing evidence text" });
      continue;
    }
    if (!planInEvidence(row.planName, evidence)) {
      rejected.push({ row, reason: "plan name not in evidence block" });
      continue;
    }
    if (!priceInEvidence(row.price, evidence)) {
      rejected.push({ row, reason: "price not found in evidence block" });
      continue;
    }
    const captureBlob = `${opts.renderedText} ${opts.html}`.replace(/\s+/g, " ");
    if (!priceInEvidence(row.price, captureBlob)) {
      rejected.push({ row, reason: "price not found in captured html" });
      continue;
    }
  if (row.billingBasis === "per_seat" && !/per\s+seat|\/\s*seat|paid seat/i.test(evidence)) {
      rejected.push({ row, reason: "per-seat basis not supported by evidence" });
      continue;
    }

    const basisMap: Record<string, string> = {
      flat: "flat_monthly",
      per_seat: "per_seat",
      usage: "unknown",
      custom: "unknown",
      unknown: "unknown",
    };
    const interval =
      row.billingInterval ?? row.displayInterval ?? "unknown";
    const evidenceLower = evidence.toLowerCase();
    if (
      interval === "monthly" &&
      /billed annually|annual billing|per year|\/yr\b|yearly/i.test(evidenceLower) &&
      !/per month|\/mo\b|monthly/i.test(evidenceLower)
    ) {
      rejected.push({ row, reason: "monthly billing not supported by annual evidence" });
      continue;
    }
    if (
      interval === "annual" &&
      /per month|\/mo\b|monthly(?! credits)/i.test(evidenceLower) &&
      !/annual|yearly|per year/i.test(evidenceLower)
    ) {
      rejected.push({ row, reason: "annual billing not supported by monthly evidence" });
      continue;
    }
    const planRow: PricingPlanRow = {
      planKey: row.planName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      planName: row.planName,
      amountText: row.displayedPriceText ?? `$${row.price}`,
      currency: row.currency ?? "USD",
      interval: interval === "unknown" ? "unknown" : interval,
      evidenceSnippet: evidence.slice(0, 240),
      billingBasis: basisMap[row.billingBasis ?? "unknown"] ?? "unknown",
    };
    const norm = normalizePlanRow(planRow);
    if (!norm.verified || norm.price.kind !== "known") {
      rejected.push({ row, reason: "normalization failed verification" });
      continue;
    }
    verifiedPlans.push(planRow);
  }

  return {
    verifiedPlans,
    rejected,
    coverageLimitations: limitations,
  };
}