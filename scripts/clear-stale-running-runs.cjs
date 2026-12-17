/** Fail runs stuck in running with expired claimed jobs (one-off repair). */
const Database = require("better-sqlite3");
const path = process.argv[2] || "/data/monday-brief.db";
const db = new Database(path);
const isoCutoff = new Date().toISOString();

const staleJobs = db
  .prepare(
    `SELECT run_id FROM job_queue
     WHERE status = 'claimed'
       AND lease_until IS NOT NULL
       AND lease_until GLOB '*T*'
       AND lease_until < ?`,
  )
  .all(isoCutoff);

for (const row of staleJobs) {
  db.prepare(
    `UPDATE job_queue SET status = 'failed', updated_at = datetime('now') WHERE run_id = ?`,
  ).run(row.run_id);
  db.prepare(
    `UPDATE runs SET status = 'failed', completed_at = datetime('now'),
     error_summary = 'Run interrupted (worker restart or expired lease). Start a new briefing.'
     WHERE id = ? AND status = 'running'`,
  ).run(row.run_id);
  console.log("cleared stale run", row.run_id);
}

console.log("done", staleJobs.length);
db.close();