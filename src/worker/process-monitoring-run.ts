import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { collectPage } from "@/src/collectors/collect-page";
import { extractVerifiedPricing } from "@/src/pricing-extraction/extract-pricing";
import {
  captureFreshnessLabelForContent,
  isVerifiedCompetitorContent,
} from "@/src/core/capture-content";
import { pricingContentHash } from "@/src/core/pricing-content-hash";
import type { PricingPlanRow } from "@/src/core/pricing";
import type { ValidatedPromotion } from "@/src/pricing-extraction/validate-promotions";
import type { SiteHook } from "@/src/collectors/extract/dom-pricing";
import {
  markPromotionsNoLongerObserved,
  promotionFingerprint,
  recordPriceStructureChanges,
  upsertPromotionEvent,
} from "@/src/monitoring/market-events";
import {
  latestVerifiedSnapshot,
  parseSnapshotPlans,
} from "@/src/storage/monitoring-store";
import { getArtifactRoot, getDb } from "@/src/storage/db";
import { logRunEvent, setRunProgress } from "@/src/storage/run-log";

type CompetitorRow = {
  id: string;
  name: string;
  pricing_url: string;
};

function siteHookFor(id: string): SiteHook {
  if (id === "lovable" || id === "replit" || id === "bolt") return id;
  return "generic";
}

function regularPlansOnly(plans: PricingPlanRow[]): PricingPlanRow[] {
  return plans.filter((p) => !p.amountText?.toLowerCase().includes("promo"));
}

export async function processMonitoringRun(runId: string): Promise<void> {
  const db = getDb();
  const competitors = db
    .prepare(
      `SELECT id, name, pricing_url FROM competitors WHERE active = 1
       ORDER BY CASE id WHEN 'lovable' THEN 1 WHEN 'replit' THEN 2 WHEN 'bolt' THEN 3 ELSE 9 END`,
    )
    .all() as CompetitorRow[];

  const metrics = {
    firecrawlRequests: 0,
    openaiRequests: 0,
    inputTokens: 0,
    outputTokens: 0,
    collectionLatencyMs: 0,
    extractionLatencyMs: 0,
  };

  const progressCompetitors = competitors.map((c) => ({
    id: c.id,
    name: c.name,
    status: "waiting",
  }));
  const pushProgress = () => setRunProgress(runId, { competitors: progressCompetitors });
  pushProgress();

  logRunEvent(runId, "info", "Monitoring run started", { competitorCount: competitors.length });

  const snapshots: unknown[] = [];
  let partial = false;

  for (const competitor of competitors) {
    const pRow = progressCompetitors.find((c) => c.id === competitor.id);
    if (pRow) pRow.status = "collecting";
    pushProgress();

    const collectStarted = Date.now();
    let pricing;
    try {
      pricing = await collectPage(runId, competitor.id, "pricing", competitor.pricing_url);
      metrics.firecrawlRequests += 1;
    } catch (err) {
      partial = true;
      logRunEvent(runId, "warn", "Collection failed", {
        competitorId: competitor.id,
        error: err instanceof Error ? err.message : String(err),
      });
      if (pRow) pRow.status = "failed";
      pushProgress();
      continue;
    }
    metrics.collectionLatencyMs += Date.now() - collectStarted;

    db.prepare(
      `INSERT INTO captures (id, run_id, competitor_id, kind, requested_url, final_url, status, screenshot_path, html_path, failure_code, collected_at, content_class, pricing_verified)
       VALUES (?, ?, ?, 'pricing', ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    ).run(
      pricing.captureId,
      runId,
      competitor.id,
      pricing.requestedUrl,
      pricing.finalUrl,
      pricing.status,
      pricing.screenshotPath,
      pricing.htmlPath,
      pricing.failureCode ?? null,
      pricing.collectedAt,
      pricing.contentClass,
    );

    const snapshotId = randomUUID();
    let verificationStatus = "unverified";
    let pricingPlans: PricingPlanRow[] = [];
    let promotions: ValidatedPromotion[] = [];
    let contentHash: string | null = null;

    if (
      pricing.status === "ok" &&
      pricing.htmlPath &&
      isVerifiedCompetitorContent(pricing.contentClass)
    ) {
      contentHash = pricingContentHash(
        fs.readFileSync(pricing.htmlPath, "utf8"),
        pricing.renderedTextSample ?? "",
      );
      const previous = latestVerifiedSnapshot(db, competitor.id);
      const forceExtract =
        !previous ||
        previous.contentHash !== contentHash ||
        Date.now() - Date.parse(previous.collectedAt) > 7 * 24 * 60 * 60 * 1000;

      const extractStarted = Date.now();
      let extraction;
      if (!forceExtract && previous) {
        pricingPlans = parseSnapshotPlans(previous.pricingJson);
        try {
          promotions = JSON.parse(previous.promotionsJson);
        } catch {
          promotions = [];
        }
        extraction = { provider: "snapshot_reuse", verifiedPromotions: promotions };
      } else {
        extraction = await extractVerifiedPricing({
          runId,
          competitorId: competitor.id,
          competitorName: competitor.name,
          sourceUrl: pricing.finalUrl,
          capturedAt: pricing.collectedAt,
          htmlPath: pricing.htmlPath,
          siteHook: siteHookFor(competitor.id),
          renderedText: pricing.renderedTextSample ?? "",
        });
        metrics.openaiRequests += extraction.openAi ? 1 : 0;
        metrics.inputTokens += extraction.openAi?.inputTokens ?? 0;
        metrics.outputTokens += extraction.openAi?.outputTokens ?? 0;
        pricingPlans = regularPlansOnly(extraction.verifiedPlans);
        promotions = extraction.verifiedPromotions;
      }
      metrics.extractionLatencyMs += Date.now() - extractStarted;

      if (pricingPlans.length > 0) {
        verificationStatus = "verified";
        db.prepare(
          `UPDATE captures SET pricing_verified = 1 WHERE id = ?`,
        ).run(pricing.captureId);

        if (previous) {
          const prevPlans = parseSnapshotPlans(previous.pricingJson);
          recordPriceStructureChanges(db, {
            competitorId: competitor.id,
            previousPlans: prevPlans,
            currentPlans: pricingPlans,
            observedAt: pricing.collectedAt,
            sourceUrl: pricing.finalUrl,
            captureId: pricing.captureId,
            snapshotId,
          });
        }

        const activeFp = new Set<string>();
        for (const promo of promotions) {
          if (!promo.verified) continue;
          const fp = promotionFingerprint(competitor.id, promo);
          activeFp.add(fp);
          upsertPromotionEvent(db, {
            competitorId: competitor.id,
            promo,
            observedAt: pricing.collectedAt,
            sourceUrl: pricing.finalUrl,
            captureId: pricing.captureId,
            snapshotId,
          });
        }
        markPromotionsNoLongerObserved(db, competitor.id, activeFp, pricing.collectedAt);
      } else {
        partial = true;
      }
    } else {
      partial = true;
      verificationStatus = "unavailable";
      logRunEvent(runId, "warn", "Pricing not verified", {
        competitorId: competitor.id,
        label: captureFreshnessLabelForContent(pricing.contentClass, "pricing"),
      });
    }

    const evidence = {
      displayScreenshot: pricing.screenshotPath,
      fullScreenshot: pricing.screenshotFullPath,
      htmlPath: pricing.htmlPath,
    };

    db.prepare(
      `INSERT INTO pricing_snapshots (
        id, monitoring_run_id, competitor_id, capture_id, source_url, collected_at,
        collection_status, verification_status, content_hash, pricing_json, promotions_json, evidence_json
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      snapshotId,
      runId,
      competitor.id,
      pricing.captureId,
      pricing.finalUrl,
      pricing.collectedAt,
      pricing.status,
      verificationStatus,
      contentHash,
      JSON.stringify(pricingPlans),
      JSON.stringify(promotions),
      JSON.stringify(evidence),
    );

    snapshots.push({ competitorId: competitor.id, snapshotId, verificationStatus });
    if (pRow) pRow.status = verificationStatus === "verified" ? "verified" : "collected";
    pushProgress();
  }

  const artifactRoot = getArtifactRoot();
  const resultPath = path.join(artifactRoot, runId, "monitoring-result.json");
  fs.mkdirSync(path.dirname(resultPath), { recursive: true });
  fs.writeFileSync(
    resultPath,
    JSON.stringify({ runId, snapshots, metrics, partial }, null, 2),
    "utf8",
  );

  db.prepare(
    `INSERT INTO monitoring_run_metrics (
      run_id, firecrawl_requests, openai_requests, input_tokens, output_tokens,
      collection_latency_ms, extraction_latency_ms, estimated_cost_usd
    ) VALUES (?,?,?,?,?,?,?,?)
     ON CONFLICT(run_id) DO UPDATE SET
      firecrawl_requests = excluded.firecrawl_requests,
      openai_requests = excluded.openai_requests,
      input_tokens = excluded.input_tokens,
      output_tokens = excluded.output_tokens,
      collection_latency_ms = excluded.collection_latency_ms,
      extraction_latency_ms = excluded.extraction_latency_ms`,
  ).run(
    runId,
    metrics.firecrawlRequests,
    metrics.openaiRequests,
    metrics.inputTokens,
    metrics.outputTokens,
    metrics.collectionLatencyMs,
    metrics.extractionLatencyMs,
    null,
  );

  db.prepare(
    `UPDATE workspace_settings SET last_monitoring_run_at = datetime('now') WHERE id = 1`,
  ).run();

  const finalStatus = partial ? "partial" : "completed";
  db.prepare(
    `UPDATE runs SET result_path = ?, status = ?, frozen_config_json = ? WHERE id = ?`,
  ).run(resultPath, finalStatus, JSON.stringify({ monitoring: true }), runId);

  const slotKey = db
    .prepare(`SELECT scheduled_slot_key FROM runs WHERE id = ?`)
    .get(runId) as { scheduled_slot_key: string | null };
  if (slotKey?.scheduled_slot_key) {
    db.prepare(
      `UPDATE monitoring_executions SET completed_at = datetime('now') WHERE slot_key = ?`,
    ).run(slotKey.scheduled_slot_key);
  }

  logRunEvent(runId, "info", "Monitoring run completed", { status: finalStatus, partial });
}