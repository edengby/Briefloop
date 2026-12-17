import fs from "node:fs";
import path from "node:path";
import { logRunEvent } from "@/src/storage/run-log";
import type { PricingExtractionResult } from "@/src/pricing-extraction/extract-pricing";

export type PricingExtractionRunDetail = {
  competitorId: string;
  competitorName: string;
  provider: string;
  extractionStatus?: string;
  billingToggleState: string;
  verifiedPlanCount: number;
  rejectedCount: number;
  rejected: {
    planName: string | null;
    price: number | null;
    priceType: string | null;
    reason: string;
    evidenceBlockId: string | null;
    evidenceTextPreview: string | null;
  }[];
  verifiedPlans: { planKey: string; planName: string; amountText: string }[];
  coverageLimitations: string[];
  openAi?: {
    model: string;
    durationMs: number;
    error?: string;
    inputTokens?: number;
    outputTokens?: number;
  };
  rawRowCount?: number;
  attestationMethods?: Record<string, number>;
};

export function buildPricingExtractionRunDetail(
  competitorId: string,
  competitorName: string,
  extraction: PricingExtractionResult,
): PricingExtractionRunDetail {
  return {
    competitorId,
    competitorName,
    provider: extraction.provider,
    extractionStatus: extraction.rawResponse?.extractionStatus,
    billingToggleState: extraction.billingToggleState,
    verifiedPlanCount: extraction.verifiedPlans.length,
    rejectedCount: extraction.rejected.length,
    rejected: extraction.rejected.map((r) => ({
      planName: r.row.planName,
      price: r.row.price,
      priceType: r.row.priceType,
      reason: r.reason,
      evidenceBlockId: r.row.evidenceBlockId,
      evidenceTextPreview: r.row.evidenceText?.replace(/\s+/g, " ").trim().slice(0, 160) ?? null,
    })),
    verifiedPlans: extraction.verifiedPlans.map((p) => ({
      planKey: p.planKey,
      planName: p.planName,
      amountText: p.amountText,
    })),
    coverageLimitations: extraction.coverageLimitations,
    openAi: extraction.openAi
      ? {
          model: extraction.openAi.model,
          durationMs: extraction.openAi.durationMs,
          error: extraction.openAi.error,
          inputTokens: extraction.openAi.inputTokens,
          outputTokens: extraction.openAi.outputTokens,
        }
      : undefined,
    rawRowCount: extraction.rawResponse?.rows?.length,
    attestationMethods: (() => {
      const m = extraction.attestationMethods ?? {};
      return Object.keys(m).length > 0 ? m : undefined;
    })(),
  };
}

/** Persist structured extraction diagnostics on the run (DB + stdout + optional artifact file). */
export function logPricingExtractionForRun(opts: {
  runId: string;
  competitorId: string;
  competitorName: string;
  htmlPath?: string;
  extraction: PricingExtractionResult;
}): void {
  const detail = buildPricingExtractionRunDetail(
    opts.competitorId,
    opts.competitorName,
    opts.extraction,
  );

  const level =
    detail.verifiedPlanCount > 0 ? "info" : detail.rejectedCount > 0 ? "warn" : "warn";
  logRunEvent(opts.runId, level, `Pricing extraction: ${opts.competitorName}`, detail);

  const reasonHistogram = new Map<string, number>();
  for (const r of detail.rejected) {
    reasonHistogram.set(r.reason, (reasonHistogram.get(r.reason) ?? 0) + 1);
  }
  const reasonSummary = [...reasonHistogram.entries()]
    .map(([reason, count]) => `${reason}(${count})`)
    .join(", ");

  console.log(
    `[briefloop:worker] run=${opts.runId.slice(0, 8)} competitor=${opts.competitorId} ` +
      `pricing verified=${detail.verifiedPlanCount} rejected=${detail.rejectedCount} ` +
      `provider=${detail.provider} status=${detail.extractionStatus ?? "n/a"} ` +
      `toggle=${detail.billingToggleState}`,
  );
  if (reasonSummary) {
    console.log(`[briefloop:worker] run=${opts.runId.slice(0, 8)} ${opts.competitorId} rejections: ${reasonSummary}`);
  }
  if (detail.attestationMethods && Object.keys(detail.attestationMethods).length > 0) {
    const attestationSummary = Object.entries(detail.attestationMethods)
      .map(([method, count]) => `${method}(${count})`)
      .join(", ");
    console.log(
      `[briefloop:worker] run=${opts.runId.slice(0, 8)} ${opts.competitorId} attestation: ${attestationSummary}`,
    );
  }
  if (detail.coverageLimitations.length > 0) {
    console.log(
      `[briefloop:worker] run=${opts.runId.slice(0, 8)} ${opts.competitorId} limitations: ${detail.coverageLimitations.slice(0, 4).join(" | ")}`,
    );
  }

  if (opts.htmlPath) {
    try {
      const outPath = path.join(
        path.dirname(opts.htmlPath),
        "extraction",
        opts.competitorId,
        "validation-summary.json",
      );
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(detail, null, 2), "utf8");
    } catch (e) {
      logRunEvent(opts.runId, "warn", "Could not write validation-summary.json", {
        competitorId: opts.competitorId,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }
}