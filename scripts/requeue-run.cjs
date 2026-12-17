const Database = require("better-sqlite3");
const runId = process.argv[2];
if (!runId) {
  console.error("usage: node scripts/requeue-run.cjs <runId>");
  process.exit(1);
}
const dbPath = process.env.DATABASE_PATH || "/data/monday-brief.db";
const db = new Database(dbPath);
const r = db
  .prepare(
    `UPDATE job_queue
     SET status = 'queued',
         lease_owner = NULL,
         lease_until = NULL,
         attempts = attempts + 1,
         updated_at = datetime('now')
     WHERE run_id = ? AND status = 'claimed'`,
  )
  .run(runId);
console.log(JSON.stringify({ runId, requeued: r.changes }));