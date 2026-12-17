import type { PricingPlanRow } from "@/src/core/pricing";
import { extractEvidenceBlocks } from "@/src/collectors/pricing-region";
import { normalizePlanRow } from "@/src/core/pricing-normalize";
import { classifyCapturedPageContent, isVerifiedCompetitorContent } from "@/src/core/capture-content";
import type { PricingExtractionResponse, PricingExtractionRow } from "@/src/pricing-extraction/schema";
import { detectBillingToggleState, type BillingToggleState } from "@/src/pricing-extraction/billing-toggle-state";
import { mapAiInterval } from "@/src/pricing-extraction/map-ai-interval";

export type ValidatedExtraction = {
  verifiedPlans: PricingPlanRow[];
  rejected: { row: PricingExtractionRow; reason: string }[];
  coverageLimitations: string[];
  billingToggleState: BillingToggleState;
};

function mergeRowEvidence(blockText: string, rowText: string | null | undefined): string {
  return [blockText, rowText ?? ""].map((s) => s.trim()).filter(Boolean).join(" ");
}

function normalizeWs(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Ensure the model quoted text that appears on the captured page (anti-hallucination, not re-extraction). */
function modelQuoteInCapture(
  quote: string,
  evidenceBlob: string,
  minLen = 8,
): boolean {
  const q = normalizeWs(quote);
  if (q.length < minLen) return false;
  const flat = normalizeWs(evidenceBlob);
  const head = q.slice(0, Math.min(80, q.length));
  return flat.includes(head);
}

function modelQuoteInEvidence(quote: string, evidence: string): boolean {
  const q = normalizeWs(quote);
  if (q.length < 8) return false;
  const ev = normalizeWs(evidence);
  return ev.includes(q.slice(0, Math.min(q.length, 120)));
}

function planMentionedInEvidence(planName: string, evidence: string): boolean {
  const n = planName.toLowerCase().trim();
  if (n.length < 2) return false;
  return normalizeWs(evidence).toLowerCase().includes(n);
}

function displayAmountFromModel(
  displayedPriceText: string | null | undefined,
  price: number,
): string {
  const raw = normalizeWs(displayedPriceText ?? "");
  return raw || `$${price}`;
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
  const captureBlob = `${opts.renderedText}\n${opts.html}`;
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
      const quote = row.evidenceText?.trim() ?? "";
      if (
        !quote ||
        !planMentionedInEvidence(row.planName, evidence || quote) ||
        !modelQuoteInCapture(quote, captureBlob, 8)
      ) {
        rejected.push({ row, reason: "contact plan missing attested evidence" });
        continue;
      }
      const evidenceSource: PricingPlanRow["evidenceSource"] = blockEvidence
        ? "evidence_block"
        : "row_text";
      verifiedPlans.push({
        planKey: row.planName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        planName: row.planName,
        amountText: row.displayedPriceText?.trim() || "Contact sales",
        currency: row.currency ?? "USD",
        interval: mapAiInterval(row.displayInterval ?? row.billingInterval),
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

    const quote = row.evidenceText?.trim() ?? "";
    if (!quote) {
      rejected.push({ row, reason: "missing evidence quote from model" });
      continue;
    }

    const blockEvidence =
      row.evidenceBlockId && blocks.has(row.evidenceBlockId)
        ? blocks.get(row.evidenceBlockId)!
        : "";
    if (row.evidenceBlockId && !blockEvidence) {
      rejected.push({ row, reason: "evidence block id not found in capture" });
      continue;
    }

    const evidence = mergeRowEvidence(blockEvidence, quote);
    if (!planMentionedInEvidence(row.planName, evidence || quote)) {
      rejected.push({ row, reason: "plan name not in model evidence" });
      continue;
    }

    if (blockEvidence && !modelQuoteInEvidence(quote, blockEvidence)) {
      rejected.push({ row, reason: "model evidence quote not in cited evidence block" });
      continue;
    }
    if (!modelQuoteInCapture(quote, captureBlob)) {
      rejected.push({ row, reason: "model evidence quote not found in capture" });
      continue;
    }

    const compareAtHints = [...evidence.matchAll(/compare-at:\$?(\d[\d,]*(?:\.\d+)?)/gi)].map((m) =>
      Number(m[1]!.replace(/,/g, "")),
    );
    if (compareAtHints.includes(row.price)) {
      rejected.push({ row, reason: "price matches compare-at strikethrough amount" });
      continue;
    }

    const basisMap: Record<string, string> = {
      flat: "flat_monthly",
      per_seat: "per_seat",
      usage: "unknown",
      custom: "unknown",
      unknown: "unknown",
    };

    const displayInterval = mapAiInterval(row.displayInterval);
    const billingInterval = mapAiInterval(row.billingInterval);
    const interval =
      displayInterval !== "unknown"
        ? displayInterval
        : billingInterval !== "unknown"
          ? billingInterval
          : "unknown";

    const billingCommitmentRaw = row.billingCommitment?.trim().toLowerCase();
    let billingCommitment: string | undefined;
    if (billingCommitmentRaw && billingCommitmentRaw !== "unknown") {
      billingCommitment =
        mapAiInterval(billingCommitmentRaw) !== "unknown"
          ? mapAiInterval(billingCommitmentRaw)
          : billingCommitmentRaw;
    }

    const evidenceSource: PricingPlanRow["evidenceSource"] = blockEvidence
      ? "evidence_block"
      : "row_text";

    const amountText = displayAmountFromModel(row.displayedPriceText, row.price);
    const planRow: PricingPlanRow = {
      planKey: row.planName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      planName: row.planName,
      amountText,
      currency: row.currency ?? "USD",
      interval: interval === "unknown" ? "unknown" : interval,
      evidenceSnippet: evidence.slice(0, 240),
      billingBasis: basisMap[row.billingBasis ?? "unknown"] ?? "unknown",
      billingCommitment,
      displayInterval:
        displayInterval === "unknown" ? undefined : String(displayInterval),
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