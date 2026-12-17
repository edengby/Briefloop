import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTempDb } from "./helpers/temp-db";
import { getDb, getArtifactRoot } from "@/src/storage/db";

vi.mock("@/src/collectors/collect-page", () => ({
  collectPage: vi.fn(async (runId: string, competitorId: string, kind: string) => {
    const root = getArtifactRoot();
    const dir = path.join(root, runId, competitorId);
    fs.mkdirSync(dir, { recursive: true });
    const htmlPath = path.join(dir, `${kind}.html`);
    const pngPath = path.join(dir, `${kind}.png`);
    fs.writeFileSync(
      htmlPath,
      kind === "pricing"
        ? `<!-- briefloop-rendered-text\nJust a moment challenge\n--><html></html>`
        : "<html><body>home</body></html>",
    );
    fs.writeFileSync(pngPath, "png");
    return {
      captureId: `cap-${runId}-${competitorId}-${kind}`,
      kind,
      requestedUrl: `https://${competitorId}.example/${kind}`,
      finalUrl: `https://${competitorId}.example/${kind}`,
      status: kind === "pricing" ? "failed" : "ok",
      screenshotPath: kind === "pricing" ? "" : pngPath,
      htmlPath,
      collectedAt: "2026-12-17T10:00:00.000Z",
      contentClass: kind === "pricing" ? "security_challenge" : "competitor_content",
      renderedTextSample: "challenge",
    };
  }),
}));

vi.mock("@/src/pricing-extraction/extract-pricing", () => ({
  extractVerifiedPricing: vi.fn(async () => ({
    provider: "dom",
    verifiedPlans: [],
    rejected: [],
    coverageLimitations: [],
  })),
}));

describe("stale fallback provenance", () => {
  const { cleanup } = useTempDb();
  afterEach(() => cleanup());

  it("uses older verified capture, not current unverified attempt", async () => {
    const db = getDb();
    const oldRun = "run-old-verified";
    const newRun = "run-new-fail";
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status) VALUES (?, 'manual', 'live', 'completed')`,
    ).run(oldRun);
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status) VALUES (?, 'manual', 'live', 'queued')`,
    ).run(newRun);
    db.prepare(
      `INSERT INTO captures (id, run_id, competitor_id, kind, requested_url, final_url, status, screenshot_path, html_path, failure_code, collected_at, content_class, pricing_verified)
       VALUES ('old-cap', ?, 'bolt', 'pricing', 'https://bolt.new/pricing', 'https://bolt.new/pricing', 'ok', '/old.png', '/old.html', NULL, '2026-12-10T08:00:00.000Z', 'competitor_content', 1)`,
    ).run(oldRun);
    db.prepare(`UPDATE competitors SET active = 0`).run();
    db.prepare(`UPDATE competitors SET active = 1 WHERE id = 'bolt'`).run();
    const { processRun } = await import("@/src/worker/process-run");
    await processRun(newRun);
    const modelPath = path.join(getArtifactRoot(), newRun, "slide-model.json");
    const model = JSON.parse(fs.readFileSync(modelPath, "utf8"));
    const pricing = model.slides.find(
      (s: { captureKind?: string }) => s.captureKind === "pricing",
    );
    expect(pricing.status).toBe("stale");
    expect(pricing.staleFromCapturedAt).toBe("2026-12-10T08:00:00.000Z");
    expect(pricing.currentAttemptAt).toBe("2026-12-17T10:00:00.000Z");
    expect(pricing.freshnessLabel).toContain("Historical verified");
  });
});