import { NextResponse } from "next/server";
import { isAuthenticated } from "@/src/lib/auth";
import { verifyMutationOrigin } from "@/src/lib/csrf";
import { getDb } from "@/src/storage/db";
import { requestRunCancel } from "@/src/worker/run-control";
import { releaseStaleJobLeases } from "@/src/worker/queue";

export async function POST(
  request: Request,
  context: { params: Promise<{ runId: string }> },
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyMutationOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { runId } = await context.params;
  const db = getDb();
  const run = db
    .prepare(`SELECT id, status FROM runs WHERE id = ?`)
    .get(runId) as { id: string; status: string } | undefined;
  if (!run) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (run.status !== "queued" && run.status !== "running") {
    return NextResponse.json({ error: "Run is not active" }, { status: 409 });
  }

  requestRunCancel(runId);

  const job = db
    .prepare(`SELECT id FROM job_queue WHERE run_id = ? AND status IN ('queued', 'claimed')`)
    .get(runId) as { id: string } | undefined;

  if (run.status === "queued") {
    if (job) {
      db.prepare(
        `UPDATE job_queue SET status = 'failed', lease_owner = NULL, lease_until = NULL, updated_at = datetime('now') WHERE id = ?`,
      ).run(job.id);
    }
    db.prepare(
      `UPDATE runs SET status = 'failed', completed_at = datetime('now'),
       error_summary = COALESCE(error_summary, 'Stopped by user.')
       WHERE id = ?`,
    ).run(runId);
    releaseStaleJobLeases();
    return NextResponse.json({ runId, status: "failed", cancelled: true });
  }

  db.prepare(
    `UPDATE runs SET status = 'failed', completed_at = datetime('now'),
     cancel_requested = 1,
     error_summary = COALESCE(error_summary, 'Stopped by user.')
     WHERE id = ? AND status = 'running'`,
  ).run(runId);
  if (job) {
    db.prepare(
      `UPDATE job_queue SET status = 'failed', lease_owner = NULL, lease_until = NULL, updated_at = datetime('now') WHERE id = ?`,
    ).run(job.id);
  }
  releaseStaleJobLeases();
  return NextResponse.json({ runId, status: "failed", cancelled: true });
}