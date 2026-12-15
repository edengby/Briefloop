import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isAuthenticated } from "@/src/lib/auth";
import { getDb } from "@/src/storage/db";
import { enqueueRun } from "@/src/worker/queue";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
         COALESCE(p.id, r.id) AS id,
         COALESCE(p.title, 'Briefloop — generating…') AS title,
         r.status,
         r.id AS runId,
         COALESCE(p.created_at, r.queued_at) AS createdAt,
         p.id IS NOT NULL AS hasDeck
       FROM runs r
       LEFT JOIN presentations p ON p.run_id = r.id AND p.deleted_at IS NULL
       WHERE r.trigger = 'manual'
       ORDER BY r.queued_at DESC
       LIMIT 50`,
    )
    .all();
  return NextResponse.json({ presentations: rows });
}

export async function POST() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const runId = randomUUID();
  const db = getDb();
  db.prepare(
    `INSERT INTO runs (id, trigger, mode, status, frozen_config_json)
     VALUES (?, 'manual', 'live', 'queued', ?)`,
  ).run(runId, JSON.stringify({ competitors: ["lovable", "replit", "bolt"] }));

  enqueueRun(runId);

  return NextResponse.json({ runId, status: "queued" }, { status: 202 });
}