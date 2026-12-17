import { randomUUID } from "node:crypto";
import { getDb } from "@/src/storage/db";

export function logRunEvent(
  runId: string,
  level: "info" | "warn" | "error",
  message: string,
  detail?: unknown,
): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO run_events (id, run_id, level, message, detail_json) VALUES (?, ?, ?, ?, ?)`,
  ).run(randomUUID(), runId, level, message, detail ? JSON.stringify(detail) : null);
}

export function setRunProgress(runId: string, progress: Record<string, unknown>): void {
  const db = getDb();
  const payload = {
    ...progress,
    progressUpdatedAt: new Date().toISOString(),
  };
  db.prepare(`UPDATE runs SET progress_json = ? WHERE id = ?`).run(
    JSON.stringify(payload),
    runId,
  );
}