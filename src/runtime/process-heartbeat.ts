import { getDb } from "@/src/storage/db";

export type RuntimeProcessName = "worker" | "scheduler";

export function touchProcessHeartbeat(name: RuntimeProcessName): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO process_heartbeats (name, last_seen) VALUES (?, ?)
     ON CONFLICT(name) DO UPDATE SET last_seen = excluded.last_seen`,
  ).run(name, now);
}