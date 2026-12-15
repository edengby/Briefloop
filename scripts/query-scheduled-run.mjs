import Database from "better-sqlite3";

const db = new Database(process.argv[2] ?? "/data/monday-brief.db");
const row = db
  .prepare(
    `SELECT se.slot_key, se.due_at, se.started_at AS se_started, se.completed_at AS se_completed,
            r.id AS runId, r.status, r.trigger, r.started_at, r.completed_at, r.cost_usd,
            p.id AS presentationId, p.pptx_path
     FROM scheduled_executions se
     JOIN runs r ON r.id = se.run_id
     LEFT JOIN presentations p ON p.run_id = r.id
     WHERE se.slot_key LIKE 'demo-%'
     ORDER BY se.due_at DESC LIMIT 1`,
  )
  .get();
console.log(JSON.stringify(row, null, 2));