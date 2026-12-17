import { getDb } from "@/src/storage/db";
import { logRunEvent } from "@/src/storage/run-log";
import { runProgressStallMs, runStallTimeoutMs } from "@/src/worker/run-control";

function parseSqliteTime(value: string | null): number | null {
  if (!value) return null;
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const t = Date.parse(normalized);
  return Number.isNaN(t) ? null : t;
}

function lastActivityMs(row: {
  status: string;
  progress_json: string | null;
  started_at: string | null;
  queued_at: string;
}): number | null {
  if (row.status === "running") {
    const stall = runProgressStallMs(row.progress_json);
    if (stall !== null) return stall;
    return parseSqliteTime(row.started_at);
  }
  if (row.status === "queued") {
    return parseSqliteTime(row.queued_at);
  }
  return null;
}

/** Mark a run and its job terminal so the UI stops showing “generating”. */
export function terminalFailRun(runId: string, errorSummary: string): boolean {
  const db = getDb();
  const result = db
    .prepare(
      `UPDATE runs SET status = 'failed',
       completed_at = datetime('now'),
       error_summary = ?,
       cancel_requested = 1
       WHERE id = ? AND status IN ('queued', 'running')`,
    )
    .run(errorSummary, runId);
  if (result.changes === 0) return false;
  db.prepare(
    `UPDATE job_queue SET status = 'failed', lease_owner = NULL, lease_until = NULL, updated_at = datetime('now')
     WHERE run_id = ? AND status IN ('queued', 'claimed')`,
  ).run(runId);
  logRunEvent(runId, "warn", "Run failed (reconcile)", { errorSummary });
  return true;
}

/**
 * Fail runs with no progress movement, and runs left in “running” after the job already ended.
 * Safe to call from a timer while another job is in flight (uses DB state only).
 */
export function reconcileInFlightRuns(now = Date.now()): number {
  const db = getDb();
  const stallMs = runStallTimeoutMs();
  let failed = 0;

  const active = db
    .prepare(
      `SELECT id, status, progress_json, started_at, queued_at FROM runs WHERE status IN ('queued', 'running')`,
    )
    .all() as {
    id: string;
    status: string;
    progress_json: string | null;
    started_at: string | null;
    queued_at: string;
  }[];

  for (const row of active) {
    const last = lastActivityMs(row);
    if (last !== null && now - last > stallMs) {
      const summary =
        row.status === "queued"
          ? "Briefing did not start in time."
          : "Generation stalled (no progress).";
      if (terminalFailRun(row.id, summary)) failed += 1;
    }
  }

  const orphans = db
    .prepare(
      `SELECT r.id FROM runs r
       INNER JOIN job_queue j ON j.run_id = r.id
       WHERE r.status = 'running' AND j.status IN ('failed', 'completed')`,
    )
    .all() as { id: string }[];

  for (const row of orphans) {
    if (
      terminalFailRun(
        row.id,
        "Run interrupted (worker stopped before finishing). Start a new briefing.",
      )
    ) {
      failed += 1;
    }
  }

  return failed;
}