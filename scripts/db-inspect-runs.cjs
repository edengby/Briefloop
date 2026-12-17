const Database = require("better-sqlite3");
const path = process.argv[2] || "/data/monday-brief.db";
const db = new Database(path, { readonly: true });

console.log(
  "inflight",
  db
    .prepare(
      "SELECT id, status, trigger, queued_at, started_at, progress_json FROM runs WHERE status IN ('queued','running') ORDER BY queued_at",
    )
    .all(),
);
console.log(
  "jobs",
  db
    .prepare(
      "SELECT id, run_id, status, lease_owner, lease_until FROM job_queue ORDER BY created_at DESC LIMIT 8",
    )
    .all(),
);

db.close();