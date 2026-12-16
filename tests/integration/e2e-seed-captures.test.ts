import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getArtifactRoot, getDb } from "@/src/storage/db";
import { seedE2ePresentations } from "../../scripts/seed-e2e-presentation";
import { useTempDb } from "../helpers/temp-db";

describe("E2E seed capture files", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
  });

  it("copies fixture PNGs into run artifact storage when fixtures exist on disk", async () => {
    ({ cleanup } = useTempDb());
    process.env.BRIEFLOOP_E2E_FIXTURE_ROOT = path.join(
      process.cwd(),
      "e2e/fixtures/screenshots",
    );
    const db = getDb();
    for (const id of ["lovable", "replit", "bolt"] as const) {
      db.prepare(
        `INSERT OR IGNORE INTO competitors (id, name, homepage_url, pricing_url, active)
         VALUES (?, ?, ?, ?, 1)`,
      ).run(id, id, `https://${id}.example`, `https://${id}.example/pricing`);
    }
    const ids = await seedE2ePresentations();
    const row = db
      .prepare(
        `SELECT screenshot_path AS p FROM captures WHERE run_id = ? AND competitor_id = 'lovable' AND kind = 'home'`,
      )
      .get(ids.manualRun) as { p: string } | undefined;
    expect(row?.p).toBeTruthy();
    expect(fs.existsSync(row!.p)).toBe(true);
    const buf = fs.readFileSync(row!.p);
    expect(buf.subarray(0, 4).toString("hex")).toBe("89504e47");
    const runDir = path.join(getArtifactRoot(), ids.manualRun, "captures");
    expect(fs.readdirSync(runDir).length).toBeGreaterThan(0);
  });
});