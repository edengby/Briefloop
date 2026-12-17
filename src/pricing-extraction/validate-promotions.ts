import type { PromotionRowSchema } from "@/src/pricing-extraction/schema";
import type { z } from "zod";

export type PromotionRow = z.infer<typeof PromotionRowSchema>;

export type ValidatedPromotion = PromotionRow & { verified: boolean; rejectReason?: string };

function evidenceInHtml(html: string, snippet: string | null | undefined): boolean {
  if (!snippet?.trim()) return false;
  const norm = snippet.replace(/\s+/g, " ").trim().slice(0, 120);
  if (norm.length < 8) return false;
  const flat = html.replace(/\s+/g, " ");
  return flat.includes(norm.slice(0, 40));
}

export function validatePromotionCandidates(opts: {
  html: string;
  promotions: PromotionRow[];
}): { verified: ValidatedPromotion[]; rejected: ValidatedPromotion[] } {
  const verified: ValidatedPromotion[] = [];
  const rejected: ValidatedPromotion[] = [];

  for (const row of opts.promotions) {
    const text = row.supportingSourceText ?? row.promotionTitle;
    if (!evidenceInHtml(opts.html, text)) {
      rejected.push({ ...row, verified: false, rejectReason: "evidence_not_in_html" });
      continue;
    }
    if (!row.promotionType) {
      rejected.push({ ...row, verified: false, rejectReason: "missing_promotion_type" });
      continue;
    }
    if (row.promotionalPrice != null && row.promotionalPrice < 0) {
      rejected.push({ ...row, verified: false, rejectReason: "invalid_price" });
      continue;
    }
    if (row.discountPercent != null && (row.discountPercent <= 0 || row.discountPercent > 100)) {
      rejected.push({ ...row, verified: false, rejectReason: "invalid_discount_percent" });
      continue;
    }
    verified.push({ ...row, verified: true });
  }

  return { verified, rejected };
}