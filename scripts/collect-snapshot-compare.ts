/**
 * One-off collect for home + pricing (Playwright path). Usage:
 *   tsx scripts/collect-snapshot-compare.ts replit
 *   tsx scripts/collect-snapshot-compare.ts lovable bolt replit
 */
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { collectPage } from "@/src/collectors/collect-page";
import { getArtifactRoot } from "@/src/storage/db";
import { getDb } from "@/src/storage/db";

const DEFAULT_IDS = ["lovable", "bolt", "replit"] as const;

async function main(): Promise<void> {
  const ids = process.argv.slice(2).length > 0 ? process.argv.slice(2) : [...DEFAULT_IDS];
  const db = getDb();
  const runId = `snapshot-${randomUUID().slice(0, 8)}`;
  console.log("runId", runId);
  console.log("artifactRoot", getArtifactRoot());

  for (const id of ids) {
    let row = db
      .prepare(
        `SELECT id, name, homepage_url AS home, pricing_url AS pricing FROM competitors WHERE id = ? AND active = 1`,
      )
      .get(id) as { id: string; name: string; home: string; pricing: string } | undefined;
    if (!row && id.includes("://")) {
      const u = new URL(id);
      const slug = u.hostname.replace(/\./g, "-");
      row = { id: slug, name: u.hostname, home: u.origin + "/", pricing: id };
    }
    if (!row) {
      console.warn("skip unknown competitor", id);
      continue;
    }
    console.log("\n===", row.name, row.id, "===");
    for (const kind of ["home", "pricing"] as const) {
      const url = kind === "home" ? row.home : row.pricing;
      const cap = await collectPage(runId, row.id, kind, url);
      let dims = "";
      if (cap.screenshotPath && fs.existsSync(cap.screenshotPath)) {
        const m = await sharp(cap.screenshotPath).metadata();
        dims = `${m.width}x${m.height}`;
      }
      const sample = cap.renderedTextSample.slice(0, 120).replace(/\s+/g, " ");
      console.log(kind, {
        status: cap.status,
        engine: cap.collectionEngine,
        contentClass: cap.contentClass,
        screenshot: cap.screenshotPath,
        dims,
        full: cap.screenshotFullPath,
        text: sample,
      });
    }
  }
  console.log("\nDone. Artifacts under", path.join(getArtifactRoot(), runId));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});