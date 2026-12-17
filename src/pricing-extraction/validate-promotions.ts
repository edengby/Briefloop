import type { PromotionRowSchema } from "@/src/pricing-extraction/schema";
import type { z } from "zod";

export type PromotionRow = z.infer<typeof PromotionRowSchema>;

export type ValidatedPromotion = PromotionRow & { verified: boolean; rejectReason?: string };

function evidenceInHtml(html: string, snippet: string | null | undefined): boolean {
  if (!snippet?.trim()) return false;
  const norm = snippet.replace(/\s+/g, " ").trim();
  const flat = html.replace(/\s+/g, " ");
  const candidates = [
    norm.slice(0, 120),
    norm.split(/\.\s*(?:The FAQ|FAQ states)/i)[0]?.trim() ?? "",
    norm.split(".")[0]?.trim() ?? "",
  ].filter((c) => c.length >= 8);
  for (const c of candidates) {
    if (flat.includes(c.slice(0, Math.min(60, c.length)))) return true;
  }
  return false;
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