import Database from "better-sqlite3";

const dbPath = process.env.DATABASE_PATH ?? "/data/monday-brief.db";
const db = new Database(dbPath, { readonly: true });

const runs = db
  .prepare(
    `SELECT id, status, trigger, queued_at AS queuedAt, completed_at AS completedAt,
            error_summary AS errorSummary, cancel_requested AS cancelRequested
     FROM runs ORDER BY queued_at DESC LIMIT 8`,
  )
  .all();
console.log("runs", JSON.stringify(runs, null, 2));

const pres = db
  .prepare(
    `SELECT p.id, p.title, p.created_at AS createdAt, p.kind, r.id AS runId, r.status AS runStatus
     FROM presentations p JOIN runs r ON r.id = p.run_id
     WHERE p.deleted_at IS NULL
     ORDER BY p.created_at DESC LIMIT 5`,
  )
  .all();
console.log("presentations", JSON.stringify(pres, null, 2));

for (const p of pres.slice(0, 1)) {
  const events = db
    .prepare(
      `SELECT level, message, detail_json AS detailJson, created_at AS createdAt
       FROM run_events WHERE run_id = ? ORDER BY rowid DESC LIMIT 40`,
    )
    .all(p.runId);
  console.log(`run_events ${p.runId}`, JSON.stringify(events, null, 2));
}