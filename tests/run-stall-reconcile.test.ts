import { afterEach, describe, expect, it } from "vitest";
import { getDb } from "@/src/storage/db";
import { setRunProgress } from "@/src/storage/run-log";
import { RunCancelledError } from "@/src/worker/run-control";
import { completeJob, enqueueRun } from "@/src/worker/queue";
import { reconcileInFlightRuns, terminalFailRun } from "@/src/worker/reconcile-runs";
import { isRunStalled, runWithRunWatchdog } from "@/src/worker/run-control";
import { useTempDb } from "./helpers/temp-db";

describe("run stall reconcile", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
  });

  it("marks running run failed when progress timestamp is stale", () => {
    ({ cleanup } = useTempDb());
    const db = getDb();
    const runId = "stall-run-1";
    const jobId = "job-1";
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, frozen_config_json, started_at, queued_at)
       VALUES (?, 'manual', 'live', 'running', '{}', datetime('now', '-20 minutes'), datetime('now', '-20 minutes'))`,
    ).run(runId);
    db.prepare(
      `INSERT INTO job_queue (id, run_id, status) VALUES (?, ?, 'claimed')`,
    ).run(jobId, runId);
    db.prepare(`UPDATE runs SET progress_json = ? WHERE id = ?`).run(
      JSON.stringify({
        competitors: [{ id: "a", name: "A", status: "collecting" }],
        progressUpdatedAt: new Date(Date.now() - 20 * 60_000).toISOString(),
      }),
      runId,
    );

    expect(isRunStalled(runId)).toBe(true);
    expect(reconcileInFlightRuns()).toBe(1);
    const run = db.prepare(`SELECT status, error_summary FROM runs WHERE id = ?`).get(runId) as {
      status: string;
      error_summary: string;
    };
    expect(run.status).toBe("failed");
    expect(run.error_summary).toContain("stalled");
    const job = db.prepare(`SELECT status FROM job_queue WHERE id = ?`).get(jobId) as {
      status: string;
    };
    expect(job.status).toBe("failed");
  });

  it("does not overwrite an already-failed run on job complete", () => {
    ({ cleanup } = useTempDb());
    const db = getDb();
    const runId = "stall-run-2";
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, frozen_config_json)
       VALUES (?, 'manual', 'live', 'failed', '{}')`,
    ).run(runId);
    const jobId = enqueueRun(runId);
    db.prepare(`UPDATE job_queue SET status = 'claimed' WHERE id = ?`).run(jobId);
    completeJob(jobId, runId, "completed");
    const row = db.prepare(`SELECT status FROM runs WHERE id = ?`).get(runId) as { status: string };
    expect(row.status).toBe("failed");
  });

  it("runWithRunWatchdog rejects when reconcile fails the run", async () => {
    ({ cleanup } = useTempDb());
    const db = getDb();
    const runId = "stall-run-3";
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, frozen_config_json, started_at)
       VALUES (?, 'manual', 'live', 'running', '{}', datetime('now'))`,
    ).run(runId);
    setRunProgress(runId, { competitors: [] });

    const work = runWithRunWatchdog(
      () => new Promise<string>((resolve) => setTimeout(() => resolve("ok"), 5_000)),
      runId,
    );

    await new Promise((r) => setTimeout(r, 30));
    terminalFailRun(runId, "Generation stalled (no progress).");

    await expect(work).rejects.toBeInstanceOf(RunCancelledError);
  });
});