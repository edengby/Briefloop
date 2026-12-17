import fs from "node:fs";
import path from "node:path";
import type Database from "better-sqlite3";
import { getArtifactRoot } from "@/src/storage/db";

function fileIfExists(p: string | null | undefined): string | null {
  if (!p?.trim()) return null;
  const resolved = path.resolve(p);
  if (!fs.existsSync(resolved)) return null;
  return resolved;
}

function slideModelImagePath(
  db: Database.Database,
  runId: string,
  competitorId: string,
  kind: "home" | "pricing",
): string | null {
  const row = db
    .prepare(`SELECT result_path AS resultPath FROM runs WHERE id = ?`)
    .get(runId) as { resultPath: string | null } | undefined;
  if (!row?.resultPath || !fs.existsSync(row.resultPath)) return null;
  try {
    const model = JSON.parse(fs.readFileSync(row.resultPath, "utf8")) as {
      slides?: {
        type: string;
        competitorId?: string;
        captureKind?: string;
        imagePath?: string;
        fullCapturePath?: string;
      }[];
    };
    const slide = model.slides?.find(
      (s) =>
        s.type === "competitor" &&
        s.competitorId === competitorId &&
        s.captureKind === kind,
    );
    return (
      fileIfExists(slide?.imagePath) ??
      fileIfExists(slide?.fullCapturePath) ??
      null
    );
  } catch {
    return null;
  }
}

export function resolveCapturePngPath(opts: {
  db: Database.Database;
  runId: string;
  competitorId: string;
  kind: "home" | "pricing";
}): string | null {
  const root = path.resolve(getArtifactRoot());
  const cap = opts.db
    .prepare(
      `SELECT screenshot_path AS screenshotPath FROM captures
       WHERE run_id = ? AND competitor_id = ? AND kind = ?
       ORDER BY collected_at DESC LIMIT 1`,
    )
    .get(opts.runId, opts.competitorId, opts.kind) as
    | { screenshotPath: string }
    | undefined;

  const candidates = [
    cap?.screenshotPath,
    slideModelImagePath(opts.db, opts.runId, opts.competitorId, opts.kind),
    path.join(root, opts.runId, opts.competitorId, `${opts.kind}-display.png`),
    path.join(root, opts.runId, opts.competitorId, `${opts.kind}-viewport.png`),
    path.join(root, opts.runId, opts.competitorId, `${opts.kind}-full.png`),
  ];

  for (const c of candidates) {
    const hit = fileIfExists(c);
    if (!hit) continue;
    if (!hit.startsWith(root)) continue;
    return hit;
  }
  return null;
}