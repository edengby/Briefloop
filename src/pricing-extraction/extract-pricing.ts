import fs from "node:fs";
import path from "node:path";
import {
  extractPricingFromDom,
  type SiteHook,
} from "@/src/collectors/extract/dom-pricing";
import { pricingExtractionProvider } from "@/src/config/pipeline";
import { normalizePlanRow } from "@/src/core/pricing-normalize";
import { extractPricingViaOpenAi, type OpenAiExtractionMeta } from "@/src/pricing-extraction/openai-provider";
import {
  validateExtractionCandidates,
  type ValidatedExtraction,
} from "@/src/pricing-extraction/validate-candidates";
import {
  validatePromotionCandidates,
  type ValidatedPromotion,
} from "@/src/pricing-extraction/validate-promotions";
import type { PricingExtractionResponse } from "@/src/pricing-extraction/schema";

export type PricingExtractionResult = ValidatedExtraction & {
  provider: string;
  openAi?: OpenAiExtractionMeta;
  rawResponse?: PricingExtractionResponse;
  verifiedPromotions: ValidatedPromotion[];
};

function domFallback(html: string, siteHook: SiteHook): PricingExtractionResult {
  const rows = extractPricingFromDom(html, siteHook);
  const verifiedPlans = rows.filter((p) => {
    const n = normalizePlanRow(p);
    return n.verified && n.price.kind === "known";
  });
  return {
    provider: "dom",
    verifiedPlans,
    verifiedPromotions: [],
    rejected: [],
    coverageLimitations:
      verifiedPlans.length === 0 ? ["DOM fallback found no verified rows."] : [],
  };
}

export async function extractVerifiedPricing(opts: {
  runId: string;
  competitorId: string;
  competitorName: string;
  sourceUrl: string;
  capturedAt: string;
  htmlPath: string;
  siteHook: SiteHook;
  renderedText: string;
  markdown?: string;
}): Promise<PricingExtractionResult> {
  const html = fs.readFileSync(opts.htmlPath, "utf8");
  const artifactDir = path.join(
    path.dirname(opts.htmlPath),
    "extraction",
    opts.competitorId,
  );

  if (pricingExtractionProvider() === "dom" || process.env.BRIEFLOOP_OFFLINE === "1") {
    return domFallback(html, opts.siteHook);
  }

  const { response, meta } = await extractPricingViaOpenAi({
    competitorName: opts.competitorName,
    sourceUrl: opts.sourceUrl,
    capturedAt: opts.capturedAt,
    html,
    markdown: opts.markdown,
    artifactDir,
  });

  const promoValidatedEarly = validatePromotionCandidates({
    html,
    promotions: response.promotions ?? [],
  });

  if (response.extractionStatus === "failed" || response.extractionStatus === "unavailable") {
    const fallback = domFallback(html, opts.siteHook);
    if (fallback.verifiedPlans.length > 0) {
      return {
        ...fallback,
        provider: "dom_after_openai_failure",
        openAi: meta,
        rawResponse: response,
        coverageLimitations: [
          ...(response.coverageLimitations ?? []),
          ...(fallback.coverageLimitations ?? []),
        ],
        verifiedPromotions: promoValidatedEarly.verified,
      };
    }
    return {
      provider: "openai",
      verifiedPlans: [],
      verifiedPromotions: promoValidatedEarly.verified,
      rejected: [],
      coverageLimitations: response.coverageLimitations ?? [meta.error ?? "extraction failed"],
      openAi: meta,
      rawResponse: response,
    };
  }

  const validated = validateExtractionCandidates({
    html,
    renderedText: opts.renderedText,
    response,
  });
  const promoValidated = validatePromotionCandidates({
    html,
    promotions: response.promotions ?? [],
  });

  const mergeResult = (
    base: ValidatedExtraction,
    provider: string,
  ): PricingExtractionResult => ({
    ...base,
    provider,
    openAi: meta,
    rawResponse: response,
    verifiedPromotions: promoValidated.verified,
  });

  if (validated.verifiedPlans.length === 0) {
    const fallback = domFallback(html, opts.siteHook);
    if (fallback.verifiedPlans.length > 0) {
      return {
        ...fallback,
        provider: "dom_after_validation_empty",
        openAi: meta,
        rawResponse: response,
        rejected: validated.rejected.map((r) => ({
          row: r.row,
          reason: r.reason,
        })) as ValidatedExtraction["rejected"],
        coverageLimitations: validated.coverageLimitations,
        verifiedPromotions: promoValidated.verified,
      };
    }
  }

  return mergeResult(validated, "openai");
}