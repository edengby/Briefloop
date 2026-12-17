import Database from "better-sqlite3";

const path = process.argv[2] ?? "./data/monday-brief.db";
const db = new Database(path, { readonly: true });

const runs = db
  .prepare(
    `SELECT id, status, trigger, created_at, started_at, completed_at FROM runs ORDER BY created_at DESC LIMIT 10`,
  )
  .all();
console.log("runs", runs);

const inflight = db
  .prepare(
    `SELECT id, status, trigger, created_at FROM runs WHERE status IN ('queued','running') ORDER BY created_at`,
  )
  .all();
console.log("inflight", inflight);

const jobs = db
  .prepare(
    `SELECT id, run_id, status, lease_owner, lease_until, updated_at FROM job_queue ORDER BY created_at DESC LIMIT 10`,
  )
  .all();
console.log("jobs", jobs);

for (const r of inflight) {
  const caps = db
    .prepare(
      `SELECT competitor_id, kind, collection_status, verification_status FROM capture_attempts WHERE run_id = ? ORDER BY competitor_id, kind`,
    )
    .all(r.id);
  console.log(`captures ${r.id}`, caps);
}

db.close();