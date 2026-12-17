import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveCapturePngPath } from "@/src/core/resolve-capture-file";
import { getDb } from "@/src/storage/db";
import { useTempDb } from "./helpers/temp-db";

describe("resolveCapturePngPath", () => {
  it("falls back to slide model imagePath when capture row path is empty", () => {
    const { cleanup, dir } = useTempDb();
    const artifactRoot = path.join(dir, "artifacts");
    const db = getDb();
    const runId = "run-fallback-test";
    const png = path.join(artifactRoot, runId, "bolt", "pricing-display.png");
    fs.mkdirSync(path.dirname(png), { recursive: true });
    fs.writeFileSync(png, Buffer.from([0x89, 0x50, 0x4e, 0x47]));

    const modelPath = path.join(artifactRoot, runId, "slide-model.json");
    fs.mkdirSync(path.dirname(modelPath), { recursive: true });
    fs.writeFileSync(
      modelPath,
      JSON.stringify({
        slides: [
          {
            type: "competitor",
            competitorId: "bolt",
            captureKind: "pricing",
            imagePath: png,
          },
        ],
      }),
    );

    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, result_path) VALUES (?, 'manual', 'live', 'partial', ?)`,
    ).run(runId, modelPath);
    db.prepare(
      `INSERT INTO captures (id, run_id, competitor_id, kind, requested_url, final_url, status, screenshot_path, html_path, collected_at, content_class, pricing_verified)
       VALUES ('cap1', ?, 'bolt', 'pricing', 'https://example.com', 'https://example.com', 'failed', '', '', datetime('now'), 'uncertain', 0)`,
    ).run(runId);

    const resolved = resolveCapturePngPath({
      db,
      runId,
      competitorId: "bolt",
      kind: "pricing",
    });
    expect(resolved).toBe(path.resolve(png));
    cleanup();
  });
});