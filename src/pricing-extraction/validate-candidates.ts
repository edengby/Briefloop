import type { PricingPlanRow } from "@/src/core/pricing";
import { extractEvidenceBlocks } from "@/src/collectors/pricing-region";
import { normalizePlanRow } from "@/src/core/pricing-normalize";
import { classifyCapturedPageContent, isVerifiedCompetitorContent } from "@/src/core/capture-content";
import type { PricingExtractionResponse, PricingExtractionRow } from "@/src/pricing-extraction/schema";
import { normalizeDisplayedAmountText } from "@/src/pricing-extraction/normalize-display-price";
import {
  applyToggleToExtractionIntervals,
  detectBillingToggleState,
  type BillingToggleState,
} from "@/src/pricing-extraction/billing-toggle-state";

export type ValidatedExtraction = {
  verifiedPlans: PricingPlanRow[];
  rejected: { row: PricingExtractionRow; reason: string }[];
  coverageLimitations: string[];
  billingToggleState: BillingToggleState;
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
  if (!n || n.length < 2) return false;
  const escaped = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp(`\\b${escaped}\\b`).test(e)) return true;
  /** Model evidence often names the plan; sanitized HTML blocks may only carry PRICE_MARKERS. */
  return e.includes(n);
}

function mergeRowEvidence(blockText: string, rowText: string | null | undefined): string {
  return [blockText, rowText ?? ""].map((s) => s.trim()).filter(Boolean).join(" ");
}

function supportsPerSeatBilling(evidence: string): boolean {
  return /per\s+seat|\/\s*seat|paid seat|\/\s*user|per\s+user/i.test(evidence);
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

  const billingToggleState = detectBillingToggleState(opts.renderedText, opts.html);

  if (!isVerifiedCompetitorContent(contentClass)) {
    limitations.push("Capture is not verified competitor content — pricing rows rejected.");
    return {
      verifiedPlans: [],
      rejected,
      coverageLimitations: limitations,
      billingToggleState,
    };
  }

  const blocks = extractEvidenceBlocks(opts.html);

  for (const row of opts.response.rows) {
    if (!row.planName) {
      rejected.push({ row, reason: "missing plan name" });
      continue;
    }
    if (row.priceType === "contact" || row.price === null) {
      const blockEvidence =
        row.evidenceBlockId && blocks.has(row.evidenceBlockId)
          ? blocks.get(row.evidenceBlockId)!
          : "";
      const evidence = mergeRowEvidence(blockEvidence, row.evidenceText);
      if (!evidence || !planInEvidence(row.planName, evidence)) {
        rejected.push({ row, reason: "contact plan missing evidence" });
        continue;
      }
      const evidenceSource: PricingPlanRow["evidenceSource"] = blockEvidence
        ? "evidence_block"
        : row.evidenceText
          ? "row_text"
          : "capture_text";
      verifiedPlans.push({
        planKey: row.planName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        planName: row.planName,
        amountText: row.displayedPriceText?.trim() || "Contact sales",
        currency: row.currency ?? "USD",
        interval: "unknown",
        evidenceSnippet: evidence.slice(0, 240),
        evidenceSource,
      });
      continue;
    }
    if (row.price === undefined) {
      rejected.push({ row, reason: "missing plan or price" });
      continue;
    }
    if (row.price === 0 && row.priceType !== "free") {
      rejected.push({ row, reason: "zero price without free plan type" });
      continue;
    }
    const blockEvidence =
      row.evidenceBlockId && blocks.has(row.evidenceBlockId)
        ? blocks.get(row.evidenceBlockId)!
        : "";
    const evidence = mergeRowEvidence(blockEvidence, row.evidenceText);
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
    const compareAtHints = [...evidence.matchAll(/compare-at:\$?(\d[\d,]*(?:\.\d+)?)/gi)].map((m) =>
      Number(m[1]!.replace(/,/g, "")),
    );
    if (compareAtHints.includes(row.price)) {
      rejected.push({ row, reason: "price matches compare-at strikethrough amount" });
      continue;
    }
    const captureBlob = `${opts.renderedText} ${opts.html}`.replace(/\s+/g, " ");
    if (!priceInEvidence(row.price, captureBlob)) {
      rejected.push({ row, reason: "price not found in captured html" });
      continue;
    }
    if (row.billingBasis === "per_seat" && !supportsPerSeatBilling(evidence)) {
      rejected.push({ row, reason: "per-seat basis not supported by evidence" });
      continue;
    }

    const evidenceLower = evidence.toLowerCase();
    const monthlyDisplayed =
      /\/mo\b|\/month|per month|monthly/i.test(evidenceLower) ||
      /\$\d[\d,.]*\s*\/\s*mo/i.test(evidenceLower);

    const basisMap: Record<string, string> = {
      flat: "flat_monthly",
      per_seat: "per_seat",
      usage: "unknown",
      custom: "unknown",
      unknown: "unknown",
    };
    const toggled = applyToggleToExtractionIntervals(
      billingToggleState,
      row.displayInterval,
      row.billingInterval,
    );
    let displayInterval = toggled.displayInterval;
    let billingCommitment = toggled.billingCommitment;
    if (billingToggleState === "monthly" && row.billingInterval === "annual" && !monthlyDisplayed) {
      displayInterval = "unknown";
      billingCommitment = "unknown";
    }
    const interval =
      displayInterval !== "unknown"
        ? displayInterval
        : monthlyDisplayed
          ? "monthly"
          : "unknown";
    const evidenceSource: PricingPlanRow["evidenceSource"] = blockEvidence
      ? "evidence_block"
      : row.evidenceText
        ? "row_text"
        : "capture_text";
    if (
      interval === "monthly" &&
      /billed annually|annual billing|per year|\/yr\b|yearly/i.test(evidenceLower) &&
      !monthlyDisplayed
    ) {
      rejected.push({ row, reason: "monthly billing not supported by annual evidence" });
      continue;
    }
    if (
      interval === "annual" &&
      monthlyDisplayed &&
      !/annual|yearly|per year|billed annually/i.test(evidenceLower)
    ) {
      rejected.push({ row, reason: "annual billing not supported by monthly evidence" });
      continue;
    }
    const amountText = normalizeDisplayedAmountText(row.displayedPriceText, row.price);
    const planRow: PricingPlanRow = {
      planKey: row.planName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      planName: row.planName,
      amountText,
      currency: row.currency ?? "USD",
      interval: interval === "unknown" ? "unknown" : interval,
      evidenceSnippet: evidence.slice(0, 240),
      billingBasis: basisMap[row.billingBasis ?? "unknown"] ?? "unknown",
      billingCommitment:
        billingCommitment === "unknown" ? undefined : String(billingCommitment),
      displayInterval: displayInterval === "unknown" ? undefined : String(displayInterval),
      evidenceSource,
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
    billingToggleState,
  };
}