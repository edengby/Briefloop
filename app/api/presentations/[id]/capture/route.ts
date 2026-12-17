import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveCapturePngPath } from "@/src/core/resolve-capture-file";
import { isAuthenticated } from "@/src/lib/auth";
import { getArtifactRoot, getDb } from "@/src/storage/db";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind");
  const competitor = url.searchParams.get("competitor");
  if (kind !== "home" && kind !== "pricing") {
    return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
  }

  const db = getDb();
  const pres = db
    .prepare(`SELECT run_id AS runId FROM presentations WHERE id = ?`)
    .get(id) as { runId: string } | undefined;
  if (!pres) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const resolved = competitor
    ? resolveCapturePngPath({
        db,
        runId: pres.runId,
        competitorId: competitor,
        kind,
      })
    : null;

  if (!resolved) {
    if (!competitor) {
      const cap = db
        .prepare(
          `SELECT screenshot_path AS screenshotPath FROM captures
           WHERE run_id = ? AND kind = ? AND status = 'ok' ORDER BY collected_at DESC LIMIT 1`,
        )
        .get(pres.runId, kind) as { screenshotPath: string } | undefined;
      const shot = cap?.screenshotPath;
      if (shot && fs.existsSync(shot)) {
        const root = path.resolve(getArtifactRoot());
        const abs = path.resolve(shot);
        if (abs.startsWith(root)) {
          const buf = fs.readFileSync(abs);
          return new NextResponse(buf, {
            headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600" },
          });
        }
      }
    }
    return NextResponse.json({ error: "Capture not found" }, { status: 404 });
  }

  const buf = fs.readFileSync(resolved);
  return new NextResponse(buf, {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=3600" },
  });
}