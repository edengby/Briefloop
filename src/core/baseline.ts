import type Database from "better-sqlite3";

export function latestScheduledBaselineRunId(
  db: Database.Database,
  beforeIso?: string,
): string | null {
  const row = db
    .prepare(
      `SELECT id FROM runs
       WHERE trigger = 'scheduled'
         AND mode = 'live'
         AND status IN ('completed', 'partial')
         AND (scheduled_slot_key IS NULL OR scheduled_slot_key NOT LIKE 'demo-%')
         AND (frozen_config_json IS NULL OR frozen_config_json NOT LIKE '%"e2e":true%')
         AND (? IS NULL OR queued_at < ?)
       ORDER BY queued_at DESC LIMIT 1`,
    )
    .get(beforeIso ?? null, beforeIso ?? null) as { id: string } | undefined;
  return row?.id ?? null;
}

export function loadCapturePlansForRun(
  db: Database.Database,
  runId: string,
  competitorId: string,
): { plansJson: string | null; capturedAt: string | null; status: string } {
  const cap = db
    .prepare(
      `SELECT c.status, c.collected_at AS collectedAt,
        (SELECT slide_model_path FROM presentations WHERE run_id = ?) AS modelPath
       FROM captures c WHERE c.run_id = ? AND c.competitor_id = ? AND c.kind = 'pricing'
       ORDER BY c.collected_at DESC LIMIT 1`,
    )
    .get(runId, runId, competitorId) as
    | { status: string; collectedAt: string; modelPath: string | null }
    | undefined;

  return {
    plansJson: null,
    capturedAt: cap?.collectedAt ?? null,
    status: cap?.status ?? "missing",
  };
}