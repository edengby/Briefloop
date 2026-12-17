import { publicBriefingEvidenceUrl } from "@/lib/briefing-evidence-link";
import { presentationSourceUrl } from "@/lib/source-url";
import type { PricingComparisonRow } from "@/src/core/pricing-comparison";

/** URL opened from PPTX/UI Evidence — anchored briefing citation, not bare competitor homepage. */
export function comparisonRowCurrentEvidenceUrl(
  row: PricingComparisonRow,
  requestedUrl?: string,
  presentationId?: string,
): string {
  if (row.currentEvidenceHref?.startsWith("http")) return row.currentEvidenceHref;
  if (presentationId && row.currentEvidenceHref) {
    const base = process.env.BRIEFLOOP_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "";
    return base ? `${base}${row.currentEvidenceHref}` : row.currentEvidenceHref;
  }
  if (presentationId) {
    return publicBriefingEvidenceUrl(
      presentationId,
      row.currentCaptureId,
      row.planKey,
      "current",
    );
  }
  const base = presentationSourceUrl(requestedUrl ?? row.currentSourceUrl, row.currentSourceUrl);
  return base || row.currentSourceUrl;
}

export function comparisonRowPreviousEvidenceUrl(
  row: PricingComparisonRow,
  presentationId?: string,
): string | null {
  if (row.previousEvidenceHref?.startsWith("http")) return row.previousEvidenceHref;
  if (presentationId && row.previousEvidenceHref) {
    const base = process.env.BRIEFLOOP_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "";
    return base ? `${base}${row.previousEvidenceHref}` : row.previousEvidenceHref;
  }
  if (presentationId && row.previousCaptureId) {
    return publicBriefingEvidenceUrl(
      presentationId,
      row.previousCaptureId,
      row.planKey,
      "previous",
    );
  }
  if (!row.previousSourceUrl) return null;
  return presentationSourceUrl(row.previousSourceUrl, row.previousSourceUrl);
}