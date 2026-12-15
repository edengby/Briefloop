import { randomUUID } from "node:crypto";
import { getDb } from "@/src/storage/db";

export type JobRow = {
  id: string;
  run_id: string;
  status: string;
};

const LEASE_SECONDS = 120;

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
  const leaseUntil = new Date(now.getTime() + LEASE_SECONDS * 1000).toISOString();

  const claim = db.transaction(() => {
    const job = db
      .prepare(
        `SELECT id, run_id, status FROM job_queue
         WHERE status = 'queued' OR (status = 'claimed' AND lease_until < datetime('now'))
         ORDER BY created_at ASC LIMIT 1`,
      )
      .get() as JobRow | undefined;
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
      `UPDATE runs SET status = 'failed', completed_at = datetime('now') WHERE id = ?`,
    ).run(runId);
    return;
  }
  const row = db
    .prepare(`SELECT status FROM runs WHERE id = ?`)
    .get(runId) as { status: string };
  const finalStatus = row.status === "partial" ? "partial" : "completed";
  db.prepare(
    `UPDATE runs SET status = ?, completed_at = datetime('now') WHERE id = ?`,
  ).run(finalStatus, runId);
}