import fs from "node:fs";
import { NextResponse } from "next/server";
import { isAuthenticated } from "@/src/lib/auth";
import { getDb } from "@/src/storage/db";
import type { SlideModel } from "@/src/presentation/slide-model";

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
      `SELECT p.id, p.title, p.slide_model_path AS slideModelPath, r.status, r.id AS runId
       FROM presentations p JOIN runs r ON r.id = p.run_id WHERE p.id = ?`,
    )
    .get(id) as
    | { id: string; title: string; slideModelPath: string; status: string; runId: string }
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
    model,
  });
}