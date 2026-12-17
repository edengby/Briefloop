import type { PricingPlanRow } from "@/src/core/pricing";
import { formatMoneyAmountText, normalizePlanRow } from "@/src/core/pricing-normalize";

export type FormattedPriceDisplay = {
  headline: string;
  sublines: string[];
};

function normalizeIntervalToken(v: string | undefined): "monthly" | "annual" | "unknown" {
  const s = String(v ?? "unknown").toLowerCase();
  if (["month", "monthly", "mo"].includes(s)) return "monthly";
  if (["year", "annual", "yearly", "yr"].includes(s)) return "annual";
  return "unknown";
}

function stripTrailingBillingUnits(text: string): string {
  return text
    .replace(
      /(?:\/\s*(?:user|seat))?(?:\/\s*(?:month|mo|yr|year|seat|user))+(?:\/\s*(?:seat|user|mo|month|yr))*$/i,
      "",
    )
    .replace(/\s*,\s*billed annually.*$/i, "")
    .replace(/\s*\/\s*month.*$/i, "")
    .trim();
}

/** Single-line price for tables and PPTX (no duplicate billing units). */
export function formatPriceCell(plan: PricingPlanRow): string {
  return formatPlanPriceDisplay(plan).headline;
}

/** Full display with billing notes (e.g. billed annually). */
export function formatPlanPriceDisplay(plan: PricingPlanRow): FormattedPriceDisplay {
  const raw = plan.amountText.trim();
  if (/^free$/i.test(raw)) {
    return { headline: "Free", sublines: [] };
  }
  if (/contact|custom|sales/i.test(raw)) {
    return { headline: "Custom", sublines: [] };
  }

  const norm = normalizePlanRow(plan);
  if (norm.price.kind === "contact") {
    return { headline: "Custom", sublines: [] };
  }

  const displayInterval = normalizeIntervalToken(plan.displayInterval ?? plan.interval);
  const commitment = normalizeIntervalToken(plan.billingCommitment ?? plan.interval);

  let amount: number | null = null;
  if (norm.price.kind === "known") {
    amount = norm.price.amount;
  } else {
    const cleaned = stripTrailingBillingUnits(raw);
    const m = cleaned.match(/(?:US\$|\$|€|£)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/);
    if (m) amount = Number(m[1]!.replace(/,/g, ""));
  }

  if (amount === null || !Number.isFinite(amount)) {
    const single = stripTrailingBillingUnits(raw);
    return { headline: single || raw, sublines: [] };
  }

  if (amount === 0) {
    const suffix = displayInterval === "annual" ? "/yr" : "/mo";
    return { headline: `$0${suffix}`, sublines: [] };
  }

  const basis =
    plan.billingBasis === "per_seat" ? "/user" : "";
  const intervalSuffix = displayInterval === "annual" ? "/yr" : "/mo";
  const headline = `${formatMoneyAmountText(amount, plan.currency)}${basis}${intervalSuffix}`;

  const sublines: string[] = [];
  if (commitment === "annual" && displayInterval === "monthly") {
    sublines.push("Billed annually");
  }
  if (
    plan.billingCommitment &&
    commitment !== displayInterval &&
    displayInterval !== "unknown" &&
    commitment !== "unknown" &&
    !sublines.includes("Billed annually")
  ) {
    sublines.push(`Billed ${plan.billingCommitment.replace(/_/g, " ")}`);
  }

  return { headline, sublines };
}

/** Detect duplicate-unit malformation for regression tests. */
export function priceTextHasDuplicateUnits(text: string): boolean {
  return /\/month\/mo|\/mo\/mo|\/seat\/mo|\/user\/month\/seat/i.test(text);
}

/** Fix legacy persisted comparison strings for display (immutable briefings). */
export function normalizePriceDisplayString(text: string): string {
  let t = text.trim();
  if (!priceTextHasDuplicateUnits(t)) return t;
  t = t.replace(/\$0\/month\/mo/i, "$0/mo");
  t = t.replace(/(\$\d[\d,.]*)\/user\/month\/seat\/mo/gi, "$1/user/mo");
  t = t.replace(/(\$\d[\d,.]*)\/month\/mo/gi, "$1/mo");
  t = t.replace(/(\$\d[\d,.]*)\/seat\/mo/gi, "$1/user/mo");
  t = t.replace(/\/month\/mo/g, "/mo");
  return t;
}