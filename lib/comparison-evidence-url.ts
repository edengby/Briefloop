import { presentationSourceUrl } from "@/lib/source-url";
import type { PricingComparisonRow } from "@/src/core/pricing-comparison";

export function comparisonRowCurrentEvidenceUrl(
  row: PricingComparisonRow,
  requestedUrl?: string,
): string {
  const base = presentationSourceUrl(requestedUrl ?? row.currentSourceUrl, row.currentSourceUrl);
  if (!base) return row.currentSourceUrl;
  return base;
}

export function comparisonRowPreviousEvidenceUrl(row: PricingComparisonRow): string | null {
  if (!row.previousSourceUrl) return null;
  return presentationSourceUrl(row.previousSourceUrl, row.previousSourceUrl);
}