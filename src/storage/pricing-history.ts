import fs from "node:fs";
import type Database from "better-sqlite3";
import type { PricingPlanRow } from "@/src/core/pricing";
import { parseSnapshotPlans } from "@/src/storage/monitoring-store";
import type { SlideModel } from "@/src/presentation/slide-model";

export type HistoricalSnapshot = {
  id: string;
  collectedAt: string;
  captureId: string | null;
  sourceUrl: string | null;
  plans: PricingPlanRow[];
};

/** Verified monitoring snapshots strictly before `beforeIso`, newest first. */
export function listVerifiedSnapshotsBefore(
  db: Database.Database,
  competitorId: string,
  beforeIso: string,
): HistoricalSnapshot[] {
  const rows = db
    .prepare(
      `SELECT id, collected_at AS collectedAt, capture_id AS captureId, source_url AS sourceUrl,
              pricing_json AS pricingJson
       FROM pricing_snapshots
       WHERE competitor_id = ?
         AND verification_status = 'verified'
         AND collected_at < ?
       ORDER BY collected_at DESC`,
    )
    .all(competitorId, beforeIso) as {
    id: string;
    collectedAt: string;
    captureId: string | null;
    sourceUrl: string | null;
    pricingJson: string;
  }[];

  return rows.map((r) => ({
    id: r.id,
    collectedAt: r.collectedAt,
    captureId: r.captureId,
    sourceUrl: r.sourceUrl,
    plans: parseSnapshotPlans(r.pricingJson),
  }));
}

/** Fallback: prior briefing capture with verified pricing when no snapshots exist. */
export function latestVerifiedCapturePlansBefore(
  db: Database.Database,
  competitorId: string,
  beforeIso: string,
  excludeRunId?: string,
): { plans: PricingPlanRow[]; captureId: string; collectedAt: string; sourceUrl: string } | null {
  const row = db
    .prepare(
      `SELECT c.id, c.collected_at AS collectedAt, c.final_url AS sourceUrl, c.run_id AS runId
       FROM captures c
       WHERE c.competitor_id = ?
         AND c.kind = 'pricing'
         AND c.status = 'ok'
         AND c.pricing_verified = 1
         AND c.content_class = 'competitor_content'
         AND c.collected_at < ?
         AND (? IS NULL OR c.run_id != ?)
       ORDER BY c.collected_at DESC LIMIT 1`,
    )
    .get(competitorId, beforeIso, excludeRunId ?? null, excludeRunId ?? null) as
    | { id: string; collectedAt: string; sourceUrl: string; runId: string }
    | undefined;

  if (!row) return null;
  const pres = db
    .prepare(`SELECT slide_model_path AS path FROM presentations WHERE run_id = ?`)
    .get(row.runId) as { path: string | null } | undefined;
  if (!pres?.path) return null;
  try {
    const model = JSON.parse(fs.readFileSync(pres.path, "utf8")) as SlideModel;
    const slide = model.slides.find(
      (s) =>
        s.type === "competitor" &&
        s.competitorId === competitorId &&
        s.captureKind === "pricing",
    );
    if (!slide || slide.type !== "competitor" || !slide.plans.length) return null;
    return {
      plans: slide.plans,
      captureId: row.id,
      collectedAt: row.collectedAt,
      sourceUrl: row.sourceUrl,
    };
  } catch {
    return null;
  }
}

/** Prior verified capture/plan sets before a timestamp (briefing runs), newest first. */
export function listBriefingCapturePlansBefore(
  db: Database.Database,
  competitorId: string,
  beforeIso: string,
): HistoricalSnapshot[] {
  const rows = db
    .prepare(
      `SELECT c.id AS captureId, c.collected_at AS collectedAt, c.final_url AS sourceUrl,
              p.slide_model_path AS modelPath
       FROM captures c
       INNER JOIN presentations p ON p.run_id = c.run_id
       WHERE c.competitor_id = ?
         AND c.kind = 'pricing'
         AND c.status = 'ok'
         AND c.pricing_verified = 1
         AND c.content_class = 'competitor_content'
         AND c.collected_at < ?
         AND p.slide_model_path IS NOT NULL
       ORDER BY c.collected_at DESC
       LIMIT 40`,
    )
    .all(competitorId, beforeIso) as {
    captureId: string;
    collectedAt: string;
    sourceUrl: string;
    modelPath: string;
  }[];

  const out: HistoricalSnapshot[] = [];
  for (const row of rows) {
    if (!fs.existsSync(row.modelPath)) continue;
    try {
      const model = JSON.parse(fs.readFileSync(row.modelPath, "utf8")) as SlideModel;
      const slide = model.slides.find(
        (s) =>
          s.type === "competitor" &&
          s.competitorId === competitorId &&
          s.captureKind === "pricing",
      );
      if (!slide || slide.type !== "competitor" || !slide.plans.length) continue;
      out.push({
        id: row.captureId,
        collectedAt: row.collectedAt,
        captureId: row.captureId,
        sourceUrl: row.sourceUrl,
        plans: slide.plans,
      });
    } catch {
      /* skip corrupt model */
    }
  }
  return out;
}