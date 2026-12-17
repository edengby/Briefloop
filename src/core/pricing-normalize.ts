import type { PricingPlanRow } from "@/src/core/pricing";

export type NormalizedPrice =
  | { kind: "known"; amount: number; currency: string; interval: string; rawText: string }
  | { kind: "contact" | "unknown"; rawText: string };

export type NormalizedPlan = {
  planKey: string;
  planName: string;
  price: NormalizedPrice;
  billingBasis: string;
  evidenceSnippet: string;
  verified: boolean;
};

const AMOUNT_RE = /(?:US\$|\$|€|£)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/;

export function formatMoneyAmountText(amount: number, currency = "USD"): string {
  const sym = currency === "EUR" ? "€" : currency === "GBP" ? "£" : "$";
  if (Number.isInteger(amount)) return `${sym}${amount}`;
  return `${sym}${amount.toFixed(2)}`;
}

export function normalizePlanRow(row: PricingPlanRow): NormalizedPlan {
  const rawText = row.amountText.trim();
  const lowerSnip = row.evidenceSnippet.toLowerCase();
  const planInSnippet =
    row.planName.length >= 3 &&
    lowerSnip.includes(row.planName.toLowerCase().slice(0, Math.min(8, row.planName.length)));

  if (/contact|custom|sales/i.test(rawText)) {
    return {
      planKey: row.planKey,
      planName: row.planName,
      price: { kind: "contact", rawText },
      billingBasis: "unknown",
      evidenceSnippet: row.evidenceSnippet,
      verified: planInSnippet,
    };
  }

  const m = rawText.match(AMOUNT_RE);
  if (!m || !planInSnippet) {
    return {
      planKey: row.planKey,
      planName: row.planName,
      price: { kind: "unknown", rawText },
      billingBasis: detectBasis(row.evidenceSnippet),
      evidenceSnippet: row.evidenceSnippet,
      verified: false,
    };
  }

  const amount = Number(m[1]!.replace(/,/g, ""));
  const billingBasis = row.billingBasis ?? detectBasis(row.evidenceSnippet);
  return {
    planKey: row.planKey,
    planName: row.planName,
    price: {
      kind: "known",
      amount,
      currency: row.currency === "unknown" ? "USD" : row.currency,
      interval: row.interval,
      rawText,
    },
    billingBasis,
    evidenceSnippet: row.evidenceSnippet,
    verified:
      Number.isFinite(amount) &&
      planInSnippet &&
      row.currency !== "unknown" &&
      (row.interval !== "unknown" || (amount === 0 && /\bfree\b/i.test(row.evidenceSnippet))),
  };
}

function detectBasis(text: string): string {
  const t = text.toLowerCase();
  if (/per\s+paid\s+seat|per seat|\/\s*seat\b|\/user|per user/.test(t)) return "per_seat";
  if (/per month|\/mo|monthly/.test(t)) return "flat_monthly";
  if (/annual|\/yr|yearly/.test(t)) return "annual";
  return "unknown";
}

export function normalizeInventory(rows: PricingPlanRow[]): NormalizedPlan[] {
  return rows.map(normalizePlanRow);
}