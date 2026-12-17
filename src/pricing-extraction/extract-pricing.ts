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
import { detectBillingToggleState } from "@/src/pricing-extraction/billing-toggle-state";
import { reconcileCoverageLimitations } from "@/src/pricing-extraction/coverage-limitations";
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

function domFallback(
  html: string,
  siteHook: SiteHook,
  renderedText = "",
): PricingExtractionResult {
  const rows = extractPricingFromDom(html, siteHook);
  const verifiedPlans = rows.filter((p) => {
    const n = normalizePlanRow(p);
    return n.verified && n.price.kind === "known";
  });
  const billingToggleState = detectBillingToggleState(renderedText, html);
  return {
    provider: "dom",
    verifiedPlans,
    verifiedPromotions: [],
    rejected: [],
    billingToggleState,
    attestationMethods: {},
    coverageLimitations: reconcileCoverageLimitations({
      limitations:
        verifiedPlans.length === 0 ? ["DOM fallback found no verified rows."] : [],
      verifiedPlanCount: verifiedPlans.length,
      toggleState: billingToggleState,
      rejectedReasons: [],
    }),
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
    return domFallback(html, opts.siteHook, opts.renderedText);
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
    return {
      provider: "openai",
      verifiedPlans: [],
      verifiedPromotions: promoValidatedEarly.verified,
      rejected: [],
      attestationMethods: {},
      billingToggleState: detectBillingToggleState(opts.renderedText, html),
      coverageLimitations: reconcileCoverageLimitations({
        limitations: response.coverageLimitations ?? [meta.error ?? "extraction failed"],
        verifiedPlanCount: 0,
        toggleState: detectBillingToggleState(opts.renderedText, html),
        rejectedReasons: [],
      }),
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
    coverageLimitations: reconcileCoverageLimitations({
      limitations: base.coverageLimitations,
      verifiedPlanCount: base.verifiedPlans.length,
      toggleState: base.billingToggleState,
      rejectedReasons: base.rejected.map((r) => r.reason),
    }),
  });

  return mergeResult(validated, "openai");
}