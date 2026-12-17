import fs from "node:fs";
import type Database from "better-sqlite3";
import {
  anchorCitationExcerpt,
  citationLabel,
  parseCaptureCitationSource,
} from "@/src/core/capture-citation";

export type RowCaptureCitation = {
  excerpt: string | null;
  collectionEngine: "firecrawl" | "playwright" | "unknown";
  firecrawlFinalUrl: string | null;
  label: string;
};

function readCaptureHtml(db: Database.Database, captureId: string): string | null {
  if (!captureId) return null;
  const row = db
    .prepare(`SELECT html_path AS htmlPath FROM captures WHERE id = ?`)
    .get(captureId) as { htmlPath: string | null } | undefined;
  const p = row?.htmlPath;
  if (!p || !fs.existsSync(p)) return null;
  return fs.readFileSync(p, "utf8");
}

export function citationForCapture(
  db: Database.Database,
  captureId: string,
  observedAt: string,
  opts: { evidenceSnippet?: string | null; planName: string },
): RowCaptureCitation | null {
  const html = readCaptureHtml(db, captureId);
  if (!html) return null;
  const source = parseCaptureCitationSource(html);
  const excerpt = anchorCitationExcerpt(source.renderedText, opts);
  return {
    excerpt,
    collectionEngine: source.collectionEngine,
    firecrawlFinalUrl: source.firecrawlFinalUrl,
    label: citationLabel(source.collectionEngine, observedAt),
  };
}