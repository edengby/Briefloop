const Database = require("better-sqlite3");
const runId = process.argv[2];
const dbPath = process.env.DATABASE_PATH || "/data/monday-brief.db";
const db = new Database(dbPath);
const run = db
  .prepare("SELECT id, status, mode, trigger, completed_at FROM runs WHERE id = ?")
  .get(runId);
const caps = db
  .prepare(
    "SELECT competitor_id, kind, status, collected_at FROM captures WHERE run_id = ?",
  )
  .all(runId);
const ev = db
  .prepare(
    "SELECT level, message, detail_json FROM run_events WHERE run_id = ? ORDER BY rowid",
  )
  .all(runId);
const pricing = ev.filter(
  (e) =>
    String(e.message).includes("Pricing extraction:") ||
    String(e.message).includes("No verified pricing"),
);
console.log(JSON.stringify({ run, caps, pricingEvents: pricing, events: ev }, null, 2));