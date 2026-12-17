import fs from "node:fs";
import { NextResponse } from "next/server";
import { briefingPptxDownloadFilename } from "@/lib/presentation-display";
import { isAuthenticated } from "@/src/lib/auth";
import { getDb } from "@/src/storage/db";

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
      `SELECT pptx_path AS pptxPath, title, created_at AS createdAt FROM presentations WHERE id = ?`,
    )
    .get(id) as { pptxPath: string | null; title: string; createdAt: string } | undefined;

  if (!row?.pptxPath || !fs.existsSync(row.pptxPath)) {
    return NextResponse.json({ error: "Not ready" }, { status: 404 });
  }

  const buf = fs.readFileSync(row.pptxPath);
  return new NextResponse(buf, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "Content-Disposition": `attachment; filename="${briefingPptxDownloadFilename(row.title, row.createdAt)}"`,
    },
  });
}