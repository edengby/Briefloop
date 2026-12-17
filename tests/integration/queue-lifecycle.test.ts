import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { getDb } from "@/src/storage/db";
import { claimNextJob, completeJob, enqueueRun } from "@/src/worker/queue";
import { useTempDb } from "../helpers/temp-db";

describe("job queue integration", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
  });

  function seedRun(): string {
    const runId = randomUUID();
    const db = getDb();
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status) VALUES (?, 'manual', 'live', 'queued')`,
    ).run(runId);
    return runId;
  }

  it("claims queued jobs atomically", () => {
    ({ cleanup } = useTempDb());
    const runId = seedRun();
    const jobId = enqueueRun(runId);
    const a = claimNextJob("worker-a");
    const b = claimNextJob("worker-b");
    expect(a?.id).toBe(jobId);
    expect(b).toBeNull();
  });

  it("recovers expired lease", () => {
    ({ cleanup } = useTempDb());
    const runId = seedRun();
    const jobId = enqueueRun(runId);
    const db = getDb();
    db.prepare(
      `UPDATE job_queue SET status = 'claimed', lease_until = datetime('now', '-5 minutes') WHERE id = ?`,
    ).run(jobId);
    const reclaimed = claimNextJob("worker-b");
    expect(reclaimed?.id).toBe(jobId);
  });

  it("recovers expired ISO lease_until (legacy worker storage)", () => {
    ({ cleanup } = useTempDb());
    const runId = seedRun();
    const jobId = enqueueRun(runId);
    const db = getDb();
    const expiredIso = new Date(Date.now() - 60_000).toISOString();
    db.prepare(
      `UPDATE job_queue SET status = 'claimed', lease_owner = 'worker-dead', lease_until = ? WHERE id = ?`,
    ).run(expiredIso, jobId);
    const reclaimed = claimNextJob("worker-b");
    expect(reclaimed?.id).toBe(jobId);
  });

  it("completes job and preserves partial run status", () => {
    ({ cleanup } = useTempDb());
    const runId = seedRun();
    const jobId = enqueueRun(runId);
    claimNextJob("worker-a");
    const db = getDb();
    db.prepare(`UPDATE runs SET status = 'partial' WHERE id = ?`).run(runId);
    completeJob(jobId, runId, "completed");
    const run = db.prepare(`SELECT status FROM runs WHERE id = ?`).get(runId) as {
      status: string;
    };
    expect(run.status).toBe("partial");
  });
});