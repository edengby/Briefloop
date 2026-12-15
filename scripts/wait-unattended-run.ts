#!/usr/bin/env tsx
/**
 * Poll for scheduled_executions row after scheduler demo window.
 */
import Database from "better-sqlite3";

const dbPath = process.env.DATABASE_PATH ?? "./data/monday-brief.db";
const deadline = Date.now() + Number(process.env.WAIT_MS ?? 180_000);

for (;;) {
  try {
    const db = new Database(dbPath, { readonly: true });
    const row = db
      .prepare(
        `SELECT se.slot_key, se.due_at, se.started_at, se.completed_at, r.status, r.id AS runId
         FROM scheduled_executions se JOIN runs r ON r.id = se.run_id
         ORDER BY se.due_at DESC LIMIT 1`,
      )
      .get();
    db.close();
    if (row) {
      console.log(JSON.stringify(row, null, 2));
      process.exit(0);
    }
  } catch {
    /* volume may be in docker */
  }
  if (Date.now() > deadline) {
    console.error("timeout waiting for scheduled_executions");
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 5000));
}