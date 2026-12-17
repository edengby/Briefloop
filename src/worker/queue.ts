import { randomUUID } from "node:crypto";
import { getDb } from "@/src/storage/db";

export type JobRow = {
  id: string;
  run_id: string;
  status: string;
};

/** Full briefing can exceed 2m (Firecrawl + OpenAI × competitors). */
const LEASE_SECONDS = 2400;

function leaseUntilSqlFromNow(now: Date): string {
  return new Date(now.getTime() + LEASE_SECONDS * 1000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
}

/** Re-queue jobs whose worker died or lease format predates SQL datetime storage. */
/** After container restart, re-queue jobs still claimed by a previous worker pid. */
export function releaseForeignJobClaims(currentWorkerId: string): number {
  const db = getDb();
  const result = db
    .prepare(
      `UPDATE job_queue
       SET status = 'queued',
           lease_owner = NULL,
           lease_until = NULL,
           attempts = attempts + 1,
           updated_at = datetime('now')
       WHERE status = 'claimed'
         AND lease_owner IS NOT NULL
         AND lease_owner != ?`,
    )
    .run(currentWorkerId);
  return result.changes;
}

export function releaseStaleJobLeases(now = new Date()): number {
  const db = getDb();
  const isoCutoff = now.toISOString();
  const result = db
    .prepare(
      `UPDATE job_queue
       SET status = 'queued',
           lease_owner = NULL,
           lease_until = NULL,
           attempts = attempts + 1,
           updated_at = datetime('now')
       WHERE status = 'claimed'
         AND lease_until IS NOT NULL
         AND (
           (lease_until GLOB '*T*' AND lease_until < ?)
           OR (lease_until NOT GLOB '*T*' AND lease_until < datetime('now'))
         )`,
    )
    .run(isoCutoff);
  return result.changes;
}

export function enqueueRun(runId: string): string {
  const db = getDb();
  const jobId = randomUUID();
  db.prepare(
    `INSERT INTO job_queue (id, run_id, status) VALUES (?, ?, 'queued')`,
  ).run(jobId, runId);
  return jobId;
}

export function claimNextJob(workerId: string): JobRow | null {
  const db = getDb();
  const now = new Date();
  releaseStaleJobLeases(now);
  const leaseUntil = leaseUntilSqlFromNow(now);
  const isoCutoff = now.toISOString();

  const claim = db.transaction(() => {
    const job = db
      .prepare(
        `SELECT id, run_id, status FROM job_queue
         WHERE status = 'queued'
            OR (
              status = 'claimed'
              AND lease_until IS NOT NULL
              AND (
                (lease_until GLOB '*T*' AND lease_until < ?)
                OR (lease_until NOT GLOB '*T*' AND lease_until < datetime('now'))
              )
            )
         ORDER BY created_at ASC LIMIT 1`,
      )
      .get(isoCutoff) as JobRow | undefined;
    if (!job) return null;

    db.prepare(
      `UPDATE job_queue SET status = 'claimed', lease_owner = ?, lease_until = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(workerId, leaseUntil, job.id);

    db.prepare(
      `UPDATE runs SET status = 'running', started_at = COALESCE(started_at, datetime('now')) WHERE id = ?`,
    ).run(job.run_id);

    return job;
  });

  return claim();
}

export function completeJob(jobId: string, runId: string, status: "completed" | "failed"): void {
  const db = getDb();
  db.prepare(
    `UPDATE job_queue SET status = ?, updated_at = datetime('now') WHERE id = ?`,
  ).run(status === "completed" ? "completed" : "failed", jobId);
  if (status === "failed") {
    db.prepare(
      `UPDATE runs SET status = 'failed', completed_at = datetime('now') WHERE id = ? AND status IN ('queued', 'running', 'partial')`,
    ).run(runId);
    return;
  }
  const row = db
    .prepare(`SELECT status FROM runs WHERE id = ?`)
    .get(runId) as { status: string };
  if (row.status === "failed" || row.status === "completed") return;
  const finalStatus = row.status === "partial" ? "partial" : "completed";
  db.prepare(
    `UPDATE runs SET status = ?, completed_at = datetime('now') WHERE id = ?`,
  ).run(finalStatus, runId);
}