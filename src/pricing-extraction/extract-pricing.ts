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
import type { PricingExtractionResponse } from "@/src/pricing-extraction/schema";

export type PricingExtractionResult = ValidatedExtraction & {
  provider: string;
  openAi?: OpenAiExtractionMeta;
  rawResponse?: PricingExtractionResponse;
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
    "..",
    "..",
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
      };
    }
    return {
      provider: "openai",
      verifiedPlans: [],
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
      };
    }
  }

  return {
    ...validated,
    provider: "openai",
    openAi: meta,
    rawResponse: response,
  };
}