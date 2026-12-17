import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isAuthenticated } from "@/src/lib/auth";
import { getDb } from "@/src/storage/db";
import { enqueueRun } from "@/src/worker/queue";
import { verifyMutationOrigin } from "@/src/lib/csrf";
import { setRunProgress } from "@/src/storage/run-log";
import { toIsoUtcFromStorage } from "@/lib/storage-datetime";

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
         p.id IS NOT NULL AS hasDeck,
         COALESCE(p.kind, r.trigger) AS kind,
         r.progress_json AS progressJson
       FROM runs r
       LEFT JOIN presentations p ON p.run_id = r.id AND p.deleted_at IS NULL
       WHERE r.trigger IN ('manual', 'scheduled')
       ORDER BY r.queued_at DESC
       LIMIT 50`,
    )
    .all();
  const presentations = (
    rows as { createdAt: string; [key: string]: unknown }[]
  ).map((row) => ({
    ...row,
    createdAt: toIsoUtcFromStorage(row.createdAt),
  }));
  return NextResponse.json({ presentations });
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyMutationOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const runId = randomUUID();
  const db = getDb();
  const competitorRows = db
    .prepare(`SELECT id, name FROM competitors WHERE active = 1 ORDER BY id`)
    .all() as { id: string; name: string }[];

  db.prepare(
    `INSERT INTO runs (id, trigger, mode, status, frozen_config_json)
     VALUES (?, 'manual', 'live', 'queued', ?)`,
  ).run(runId, JSON.stringify({ competitors: competitorRows.map((c) => c.id) }));

  setRunProgress(runId, {
    competitors: competitorRows.map((c) => ({ id: c.id, name: c.name, status: "waiting" })),
  });

  enqueueRun(runId);

  return NextResponse.json({ runId, status: "queued" }, { status: 202 });
}