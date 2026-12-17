import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { collectPage } from "@/src/collectors/collect-page";
import {
  assertRunActive,
  collectPageWithTimeout,
  runWithRunWatchdog,
} from "@/src/worker/run-control";
import { extractVerifiedPricing } from "@/src/pricing-extraction/extract-pricing";
import { logPricingExtractionForRun } from "@/src/pricing-extraction/extraction-run-log";
import {
  captureFreshnessLabelForContent,
  isVerifiedCompetitorContent,
} from "@/src/core/capture-content";
import { parseCaptureCitationSource } from "@/src/core/capture-citation";
import { publicBriefingEvidenceUrl } from "@/lib/briefing-evidence-link";
import { presentationSourceUrl } from "@/lib/source-url";
import { type SiteHook } from "@/src/collectors/extract/dom-pricing";
import { writePptx } from "@/src/presentation/export-pptx";
import type { PricingPlanRow } from "@/src/core/pricing";
import type { DeckFinding, SlideDefinition, SlideModel } from "@/src/presentation/slide-model";
import {
  comparePricingEvidence,
  deckFindingsFromCompare,
  validateExtractedInventory,
} from "@/src/core/pricing-intelligence";
import { actionForChange, confidenceForChange, whyForChange } from "@/src/core/actions";
import { latestScheduledBaselineRunId } from "@/src/core/baseline";
import { BRIEFLOOP_CONFIG } from "@/src/config";
import { getArtifactRoot, getDb } from "@/src/storage/db";
import { logRunEvent, setRunProgress } from "@/src/storage/run-log";
import { listMarketEventsForPresentation } from "@/src/monitoring/market-events";
import { buildPricingComparisonRows } from "@/src/core/pricing-comparison-build";
import type { MarketActivitySlideItem } from "@/src/monitoring/market-event-types";
import {
  formatExecutiveCoverageGaps,
  formatExecutivePricingSummary,
  rollupPricingComparisons,
} from "@/src/presentation/executive-summary";

type CompetitorRow = {
  id: string;
  name: string;
  homepage_url: string;
  pricing_url: string;
};

const SITE_HOOK_GENERIC: SiteHook = "generic";

function persistCapture(
  runId: string,
  competitorId: string,
  cap: Awaited<ReturnType<typeof collectPage>>,
): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO captures (id, run_id, competitor_id, kind, requested_url, final_url, status, screenshot_path, html_path, failure_code, collected_at, content_class, pricing_verified)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    cap.captureId,
    runId,
    competitorId,
    cap.kind === "home" ? "home" : "pricing",
    cap.requestedUrl,
    cap.finalUrl,
    cap.status,
    cap.screenshotPath,
    cap.htmlPath,
    cap.failureCode ?? null,
    cap.collectedAt,
    cap.contentClass,
    0,
  );
}

function updateCaptureVerification(
  captureId: string,
  contentClass: string,
  pricingVerified: boolean,
): void {
  getDb()
    .prepare(`UPDATE captures SET content_class = ?, pricing_verified = ? WHERE id = ?`)
    .run(contentClass, pricingVerified ? 1 : 0, captureId);
}

function loadBaselinePlans(
  baselineRunId: string | null,
  competitorId: string,
): PricingPlanRow[] {
  if (!baselineRunId) return [];
  const db = getDb();
  const row = db
    .prepare(`SELECT slide_model_path FROM presentations WHERE run_id = ?`)
    .get(baselineRunId) as { slide_model_path: string } | undefined;
  if (!row?.slide_model_path || !fs.existsSync(row.slide_model_path)) return [];
  const model = JSON.parse(fs.readFileSync(row.slide_model_path, "utf8")) as SlideModel;
  const slide = model.slides.find(
    (s) => s.type === "competitor" && s.competitorId === competitorId && s.captureKind === "pricing",
  );
  if (!slide || slide.type !== "competitor") return [];
  return slide.plans;
}

function latestVerifiedStaleCapture(
  excludeRunId: string,
  competitorId: string,
  kind: "home" | "pricing",
) {
  const db = getDb();
  const pricingClause =
    kind === "pricing"
      ? ` AND pricing_verified = 1`
      : ` AND content_class = 'competitor_content'`;
  return db
    .prepare(
      `SELECT id, screenshot_path, collected_at, final_url, requested_url FROM captures
       WHERE competitor_id = ? AND kind = ? AND status = 'ok' AND run_id != ?
         AND content_class = 'competitor_content'${pricingClause}
       ORDER BY collected_at DESC LIMIT 1`,
    )
    .get(competitorId, kind, excludeRunId) as
    | {
        id: string;
        screenshot_path: string;
        collected_at: string;
        final_url: string;
        requested_url: string;
      }
    | undefined;
}

export async function processRun(runId: string): Promise<void> {
  assertRunActive(runId);
  const db = getDb();
  const run = db
    .prepare(`SELECT trigger, mode FROM runs WHERE id = ?`)
    .get(runId) as { trigger: string; mode: string };

  const competitors = db
    .prepare(
      `SELECT id, name, homepage_url, pricing_url FROM competitors WHERE active = 1
       ORDER BY CASE id WHEN 'lovable' THEN 1 WHEN 'replit' THEN 2 WHEN 'bolt' THEN 3 ELSE 9 END`,
    )
    .all() as CompetitorRow[];

  if (competitors.length === 0) throw new Error("No active competitors configured");

  const isManual = run.trigger === "manual";
  const baselineRunId = isManual
    ? latestScheduledBaselineRunId(db)
  : latestScheduledBaselineRunId(db, new Date().toISOString());

  if (isManual) {
    db.prepare(`UPDATE runs SET baseline_run_id = ? WHERE id = ?`).run(baselineRunId, runId);
  }

  logRunEvent(runId, "info", "Run started", { trigger: run.trigger, baselineRunId });
  const slideCompetitors: SlideDefinition[] = [];
  const findings: DeckFinding[] = [];
  const coverageGaps: string[] = [];
  const competitorCoverage: { name: string; verified: boolean; homepageOk: boolean }[] = [];
  const generatedAt = new Date().toISOString();
  let partialWarning: string | undefined;

  const progressCompetitors = competitors.map((c) => ({
    id: c.id,
    name: c.name,
    status: "waiting",
  }));
  const pushProgress = () => setRunProgress(runId, { competitors: progressCompetitors });

  pushProgress();

  for (const competitor of competitors) {
    assertRunActive(runId);
    const pRow = progressCompetitors.find((c) => c.id === competitor.id);
    if (pRow) pRow.status = "collecting";
    pushProgress();
    logRunEvent(runId, "info", `Collecting ${competitor.name}`, {
      competitorId: competitor.id,
      homepageUrl: competitor.homepage_url,
      pricingUrl: competitor.pricing_url,
    });
    const home = await collectPageWithTimeout(
      () => collectPage(runId, competitor.id, "home", competitor.homepage_url),
      { runId },
    );
    assertRunActive(runId);
    const pricing = await collectPageWithTimeout(
      () => collectPage(runId, competitor.id, "pricing", competitor.pricing_url),
      { runId },
    );
    persistCapture(runId, competitor.id, home);
    persistCapture(runId, competitor.id, pricing);
    logRunEvent(runId, "info", `Capture finished: ${competitor.name}`, {
      competitorId: competitor.id,
      home: { status: home.status, contentClass: home.contentClass, engine: home.collectionEngine },
      pricing: {
        status: pricing.status,
        contentClass: pricing.contentClass,
        engine: pricing.collectionEngine,
      },
    });

    const homeSlide = buildCaptureSlide(competitor, "home", home);
    const pricingSlide = buildCaptureSlide(competitor, "pricing", pricing);

    if (!isVerifiedCompetitorContent(home.contentClass)) {
      homeSlide.status = "failed";
      homeSlide.freshnessLabel = captureFreshnessLabelForContent(home.contentClass, "home");
      coverageGaps.push(`${competitor.name} homepage: ${homeSlide.freshnessLabel}`);
    }
    if (!isVerifiedCompetitorContent(pricing.contentClass)) {
      pricingSlide.status = "failed";
      pricingSlide.freshnessLabel = captureFreshnessLabelForContent(pricing.contentClass, "pricing");
      pricingSlide.plans = [];
      pricingSlide.pricingVerified = false;
      coverageGaps.push(`${competitor.name} pricing page: ${pricingSlide.freshnessLabel}`);
      partialWarning =
        partialWarning ?? `Blocked or challenge pages on ${competitor.name} pricing capture.`;
    }

    if (
      pricing.status === "ok" &&
      pricing.htmlPath &&
      isVerifiedCompetitorContent(pricing.contentClass)
    ) {
      assertRunActive(runId);
      if (pRow) pRow.status = "extracting";
      pushProgress();
      const pricingHtml = fs.readFileSync(pricing.htmlPath, "utf8");
      const citationSource = parseCaptureCitationSource(pricingHtml);
      const extraction = await runWithRunWatchdog(
        () =>
          extractVerifiedPricing({
            runId,
            competitorId: competitor.id,
            competitorName: competitor.name,
            sourceUrl: pricing.finalUrl,
            capturedAt: pricing.collectedAt,
            htmlPath: pricing.htmlPath,
            siteHook: SITE_HOOK_GENERIC,
            renderedText: citationSource.renderedText || (pricing.renderedTextSample ?? ""),
            markdown: citationSource.renderedText || undefined,
          }),
        runId,
      );
      if (extraction.coverageLimitations.length > 0) {
        for (const lim of extraction.coverageLimitations) {
          coverageGaps.push(`${competitor.name} pricing extraction: ${lim}`);
        }
      }
      logPricingExtractionForRun({
        runId,
        competitorId: competitor.id,
        competitorName: competitor.name,
        htmlPath: pricing.htmlPath,
        extraction,
      });
      const verifiedPlans = extraction.verifiedPlans;
      pricingSlide.plans = verifiedPlans;
      const { verified } = validateExtractedInventory(verifiedPlans);
      const hasVerifiedPricing = verified.length > 0;
      pricingSlide.pricingVerified = hasVerifiedPricing;

      if (!hasVerifiedPricing) {
        pricingSlide.status = "failed";
        pricingSlide.freshnessLabel =
          "Pricing page captured; plan prices could not be verified from the page.";
        coverageGaps.push(
          `${competitor.name} pricing: no plan prices passed validation (e.g. plan-boundary or billing context).`,
        );
        logRunEvent(runId, "warn", `No verified pricing rows: ${competitor.name}`, {
          competitorId: competitor.id,
          rejectedSample: extraction.rejected.slice(0, 8).map((r) => ({
            planName: r.row.planName,
            reason: r.reason,
          })),
        });
        partialWarning =
          partialWarning ??
          `Pricing extraction unverified for ${competitor.name} (capture succeeded, no validated plan rows).`;
      } else {
        pricingSlide.status = "ok";
        pricingSlide.freshnessLabel = captureFreshnessLabelForContent(
          pricing.contentClass,
          "pricing",
        );

        const verifiedRows = verifiedPlans;
        const baselinePlans = loadBaselinePlans(baselineRunId, competitor.id);
        const cmp = comparePricingEvidence(baselinePlans, verifiedRows);
        if (cmp.changes.length > 0 && run.mode !== "replay") {
          const deckFs = deckFindingsFromCompare(cmp, {
            competitorId: competitor.id,
            competitorName: competitor.name,
            provenance: {
              evidenceMode: "live",
              sourceLabel: pricing.finalUrl,
              sourceUrl: pricing.finalUrl,
              captureId: pricing.captureId,
            },
          }).map((f) => ({
            ...f,
            action: actionForChange(competitor.name, f.change),
            why: whyForChange(f.change, {
              sourceLabel: pricing.finalUrl,
              evidenceMode: "live",
            }),
            confidence: confidenceForChange(f.change, "live"),
          }));
          findings.push(...deckFs);
        } else if (cmp.changes.length > 0 && run.mode === "replay") {
          const deckFs = deckFindingsFromCompare(cmp, {
            competitorId: competitor.id,
            competitorName: competitor.name,
            provenance: {
              evidenceMode: "recorded",
              sourceLabel: pricing.finalUrl,
              sourceUrl: pricing.finalUrl,
              captureId: pricing.captureId,
            },
          }).map((f) => ({
            ...f,
            action: actionForChange(competitor.name, f.change),
            why: whyForChange(f.change, {
              sourceLabel: pricing.finalUrl,
              evidenceMode: "recorded",
            }),
            confidence: confidenceForChange(f.change, "recorded"),
          }));
          findings.push(...deckFs);
        }
        if (!cmp.comparable && cmp.reason && baselineRunId) {
          partialWarning = partialWarning ?? cmp.reason;
        }

        pricingSlide.comparisonRows = buildPricingComparisonRows(db, competitor.id, {
          plans: pricingSlide.plans,
          captureId: pricingSlide.captureId,
          capturedAt: pricingSlide.capturedAt,
          sourceUrl: pricingSlide.sourceUrl,
          requestedUrl: pricingSlide.requestedUrl,
          pricingVerified: pricingSlide.pricingVerified,
        });
      }
    } else if (pricing.status !== "ok") {
      const stale = latestVerifiedStaleCapture(runId, competitor.id, "pricing");
      pricingSlide.currentAttemptAt = pricing.collectedAt;
      if (stale) {
        pricingSlide.status = "stale";
        pricingSlide.imagePath = stale.screenshot_path;
        pricingSlide.staleFromCaptureId = stale.id;
        pricingSlide.staleFromCapturedAt = stale.collected_at;
        pricingSlide.captureId = stale.id;
        pricingSlide.capturedAt = stale.collected_at;
        pricingSlide.freshnessLabel = `Historical verified capture from ${stale.collected_at} (current collection failed)`;
        pricingSlide.sourceUrl = stale.final_url;
        pricingSlide.presentationSourceUrl = presentationSourceUrl(
          stale.requested_url,
          stale.final_url,
        );
      } else {
        pricingSlide.status = "unavailable";
        pricingSlide.freshnessLabel = "Source unavailable — no verified historical capture";
      }
      partialWarning = partialWarning ?? `Pricing capture failed for ${competitor.name}`;
    }

    updateCaptureVerification(
      pricing.captureId,
      pricing.contentClass,
      Boolean(pricingSlide.pricingVerified),
    );
    updateCaptureVerification(home.captureId, home.contentClass, false);

    competitorCoverage.push({
      name: competitor.name,
      verified: Boolean(pricingSlide.pricingVerified),
      homepageOk: isVerifiedCompetitorContent(home.contentClass),
    });

    slideCompetitors.push(homeSlide, pricingSlide);
    if (pRow) {
      pRow.status =
        pricingSlide.status === "ok" && pricingSlide.pricingVerified ? "verified" : "collected";
    }
    pushProgress();
  }

  let periodStart = generatedAt;
  if (baselineRunId) {
    const baselineRow = db
      .prepare(`SELECT queued_at FROM runs WHERE id = ?`)
      .get(baselineRunId) as { queued_at: string } | undefined;
    if (baselineRow?.queued_at) periodStart = baselineRow.queued_at;
  } else {
    periodStart = new Date(Date.parse(generatedAt) - 7 * 24 * 60 * 60 * 1000).toISOString();
  }

  const marketEvents = listMarketEventsForPresentation(db, periodStart, generatedAt);
  const marketActivityThisWeek: MarketActivitySlideItem[] = marketEvents.map((ev) => {
    const comp = competitors.find((c) => c.id === ev.competitorId);
    return {
      competitorId: ev.competitorId,
      competitorName: comp?.name ?? ev.competitorId,
      eventType: ev.eventType,
      description: ev.description ?? ev.promotionTitle ?? ev.eventType,
      originalPriceText: ev.originalPriceText,
      currentPriceText: ev.currentPriceText,
      conditions: ev.eligibilityRestrictions,
      observationPeriod: `${periodStart.slice(0, 10)} → ${generatedAt.slice(0, 10)}`,
      sourceUrl: ev.sourceUrl,
      captureId: ev.latestCaptureId,
      status: ev.status,
      firstObservedAt: ev.firstObservedAt,
      explicitExpirationDate: ev.explicitExpirationDate,
    };
  });

  const pricingRollup = rollupPricingComparisons(slideCompetitors);
  const pricingComparisonSummary = formatExecutivePricingSummary(pricingRollup, {
    totalCompetitors: competitors.length,
    findingsCount: findings.length,
    marketEventsCount: marketActivityThisWeek.length,
  });

  const summarySlide: SlideDefinition = {
    type: "summary",
    title: `${BRIEFLOOP_CONFIG.productName} — weekly summary`,
    generatedAt,
    comparisonPeriod: baselineRunId
      ? `Since scheduled baseline ${baselineRunId.slice(0, 8)}`
      : "No scheduled baseline yet",
    baselineRunId,
    baselineStatus: baselineRunId ? "available" : "first_run",
    findings,
    noVerifiedChanges:
      findings.length === 0 && marketActivityThisWeek.length === 0 && Boolean(baselineRunId),
    partialWarning,
    pricingComparisonSummary,
    coverageGaps:
      coverageGaps.length > 0 || partialWarning || competitorCoverage.length > 0
        ? formatExecutiveCoverageGaps(coverageGaps, {
            partialWarning,
            pricingVerifiedByCompetitor: competitorCoverage,
          })
        : undefined,
    marketActivityThisWeek:
      marketActivityThisWeek.length > 0 ? marketActivityThisWeek : undefined,
  };

  const presentationId = randomUUID();
  attachComparisonEvidenceHrefs(slideCompetitors, presentationId);

  const model: SlideModel = {
    runId,
    presentationId,
    title: summarySlide.title,
    createdAt: generatedAt,
    evidenceMode: run.mode === "replay" ? "recorded" : "live",
    slides: [summarySlide, ...slideCompetitors],
  };

  const artifactRoot = getArtifactRoot();
  const modelPath = path.join(artifactRoot, runId, "slide-model.json");
  const pptxPath = path.join(artifactRoot, runId, "briefloop-briefing.pptx");
  fs.mkdirSync(path.dirname(modelPath), { recursive: true });
  fs.writeFileSync(modelPath, JSON.stringify(model, null, 2), "utf8");
  await writePptx(model, pptxPath);
  const kind = run.trigger === "scheduled" ? "scheduled" : "manual";
  db.prepare(
    `INSERT INTO presentations (id, run_id, title, kind, slide_model_path, pptx_path)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(presentationId, runId, model.title, kind, modelPath, pptxPath);

  const finalStatus = partialWarning ? "partial" : "completed";
  db.prepare(
    `UPDATE runs SET result_path = ?, deck_path = ?, status = ?, frozen_config_json = ?, cost_usd = 0 WHERE id = ?`,
  ).run(
    modelPath,
    pptxPath,
    finalStatus,
    JSON.stringify({ competitors: competitors.map((c) => c.id) }),
    runId,
  );

  logRunEvent(runId, "info", "Run completed", {
    presentationId,
    slideCount: model.slides.length,
    findingCount: findings.length,
    status: finalStatus,
  });
}

/** @deprecated use processRun */
export const processManualRun = processRun;

function attachComparisonEvidenceHrefs(
  slides: SlideDefinition[],
  presentationId: string,
): void {
  for (const slide of slides) {
    if (slide.type !== "competitor" || !slide.comparisonRows?.length) continue;
    slide.comparisonRows = slide.comparisonRows.map((row) => ({
      ...row,
      currentEvidenceHref: publicBriefingEvidenceUrl(
        presentationId,
        row.currentCaptureId,
        row.planKey,
        "current",
      ),
      previousEvidenceHref:
        row.previousCaptureId &&
        publicBriefingEvidenceUrl(
          presentationId,
          row.previousCaptureId,
          row.planKey,
          "previous",
        ),
    }));
  }
}

function buildCaptureSlide(
  competitor: CompetitorRow,
  kind: "home" | "pricing",
  cap: Awaited<ReturnType<typeof collectPage>>,
): Extract<SlideDefinition, { type: "competitor" }> {
  const canonical = presentationSourceUrl(cap.requestedUrl, cap.finalUrl);
  const contentOk =
    cap.status === "ok" && isVerifiedCompetitorContent(cap.contentClass);
  return {
    type: "competitor",
    competitorId: competitor.id,
    competitorName: competitor.name,
    captureKind: kind,
    imagePath: cap.screenshotPath,
    fullCapturePath: cap.screenshotFullPath,
    captureId: cap.captureId,
    capturedAt: cap.collectedAt,
    plans: [],
    sourceUrl: cap.finalUrl,
    requestedUrl: cap.requestedUrl,
    presentationSourceUrl: canonical,
    collectionEngine: cap.collectionEngine,
    status: cap.status === "ok" && contentOk ? "ok" : "failed",
    freshnessLabel:
      cap.status === "ok"
        ? captureFreshnessLabelForContent(cap.contentClass, kind)
        : undefined,
  };
}