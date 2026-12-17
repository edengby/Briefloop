import { runMigrations } from "@/src/storage/migrate";
import { closeDb, getDb } from "@/src/storage/db";
import { claimNextJob, completeJob, releaseStaleJobLeases } from "@/src/worker/queue";
import { processRun } from "@/src/worker/process-run";
import { processMonitoringRun } from "@/src/worker/process-monitoring-run";

runMigrations();
const released = releaseStaleJobLeases();
if (released > 0) {
  console.log(`[briefloop:worker] released ${released} stale job lease(s)`);
}
console.log("[briefloop:worker] ready");

const workerId = `worker-${process.pid}`;
const pollMs = 2000;

async function tick(): Promise<void> {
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
    console.error("run failed:", err instanceof Error ? err.message : err);
    completeJob(job.id, job.run_id, "failed");
  }
}

async function loop(): Promise<void> {
  for (;;) {
    await tick();
    await new Promise((r) => setTimeout(r, pollMs));
  }
}

process.on("SIGINT", () => {
  closeDb();
  process.exit(0);
});

void loop();