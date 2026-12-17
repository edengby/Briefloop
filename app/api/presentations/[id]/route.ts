import fs from "node:fs";
import { NextResponse } from "next/server";
import { isAuthenticated } from "@/src/lib/auth";
import { getDb } from "@/src/storage/db";
import type { SlideModel } from "@/src/presentation/slide-model";
import { toIsoUtcFromStorage } from "@/lib/storage-datetime";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.id, p.title, p.kind, p.created_at AS createdAt,
              p.slide_model_path AS slideModelPath, r.status, r.id AS runId, r.progress_json AS progressJson
       FROM presentations p JOIN runs r ON r.id = p.run_id WHERE p.id = ?`,
    )
    .get(id) as
    | {
        id: string;
        title: string;
        kind: string;
        createdAt: string;
        slideModelPath: string;
        status: string;
        runId: string;
        progressJson: string | null;
      }
    | undefined;

  if (!row?.slideModelPath || !fs.existsSync(row.slideModelPath)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const model = JSON.parse(fs.readFileSync(row.slideModelPath, "utf8")) as SlideModel;
  return NextResponse.json({
    id: row.id,
    runId: row.runId,
    status: row.status,
    title: row.title,
    kind: row.kind,
    createdAt: toIsoUtcFromStorage(row.createdAt),
    model,
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { isAuthenticated } = await import("@/src/lib/auth");
  const { verifyMutationOrigin } = await import("@/src/lib/csrf");
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyMutationOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await context.params;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.id, p.kind, r.status FROM presentations p JOIN runs r ON r.id = p.run_id
       WHERE p.id = ? AND p.deleted_at IS NULL`,
    )
    .get(id) as { id: string; kind: string; status: string } | undefined;
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (row.kind !== "manual") {
    return NextResponse.json({ error: "Only manual presentations can be deleted" }, { status: 403 });
  }
  if (row.status === "queued" || row.status === "running") {
    return NextResponse.json({ error: "Cannot delete in-flight run" }, { status: 409 });
  }
  db.prepare(`UPDATE presentations SET deleted_at = datetime('now') WHERE id = ?`).run(id);
  return NextResponse.json({ ok: true });
}