import { runMigrations } from "@/src/storage/migrate";
import { closeDb, getDb } from "@/src/storage/db";
import {
  claimNextJob,
  completeJob,
  releaseForeignJobClaims,
  releaseStaleJobLeases,
} from "@/src/worker/queue";
import { reconcileInFlightRuns } from "@/src/worker/reconcile-runs";
import {
  RunCancelledError,
  RunStalledError,
  RunTimedOutError,
} from "@/src/worker/run-control";
import { processRun } from "@/src/worker/process-run";
import { processMonitoringRun } from "@/src/worker/process-monitoring-run";
import { touchProcessHeartbeat } from "@/src/runtime/process-heartbeat";

runMigrations();
const workerId = `worker-${process.pid}`;
const foreign = releaseForeignJobClaims(workerId);
if (foreign > 0) {
  console.log(`[briefloop:worker] re-queued ${foreign} job(s) from previous worker`);
}
const released = releaseStaleJobLeases();
if (released > 0) {
  console.log(`[briefloop:worker] released ${released} stale job lease(s)`);
}
console.log("[briefloop:worker] ready");
const pollMs = 2000;
const reconcileMs = 15_000;

setInterval(() => {
  try {
    const n = reconcileInFlightRuns();
    if (n > 0) console.log(`[briefloop:worker] reconciled ${n} stalled run(s)`);
  } catch (err) {
    console.error("[briefloop:worker] reconcile failed:", err instanceof Error ? err.message : err);
  }
}, reconcileMs);

async function tick(): Promise<void> {
  reconcileInFlightRuns();
  const job = claimNextJob(workerId);
  if (!job) return;
  try {
    const run = getDb()
      .prepare(`SELECT trigger FROM runs WHERE id = ?`)
      .get(job.run_id) as { trigger: string };
    if (run.trigger === "monitoring") {
      await processMonitoringRun(job.run_id);
    } else {
      await processRun(job.run_id);
    }
    completeJob(job.id, job.run_id, "completed");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("run failed:", msg);
    const db = getDb();
    const summary =
      err instanceof RunCancelledError
        ? "Stopped by user."
        : err instanceof RunTimedOutError
          ? "Generation timed out."
          : err instanceof RunStalledError
            ? "Generation stalled (no progress)."
            : msg.slice(0, 240);
    db.prepare(
      `UPDATE runs SET error_summary = COALESCE(error_summary, ?) WHERE id = ?`,
    ).run(summary, job.run_id);
    completeJob(job.id, job.run_id, "failed");
  }
}

async function loop(): Promise<void> {
  for (;;) {
    touchProcessHeartbeat("worker");
    await tick();
    await new Promise((r) => setTimeout(r, pollMs));
  }
}

let stopping = false;

function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`[briefloop:worker] ${signal} — closing`);
  closeDb();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

void loop();