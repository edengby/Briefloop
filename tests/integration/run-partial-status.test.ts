import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTempDb } from "../helpers/temp-db";
import { getDb, getArtifactRoot } from "@/src/storage/db";

vi.mock("@/src/collectors/collect-page", () => ({
  collectPage: vi.fn(async (runId: string, competitorId: string, kind: string) => {
    const root = getArtifactRoot();
    const dir = path.join(root, runId, competitorId);
    fs.mkdirSync(dir, { recursive: true });
    const htmlPath = path.join(dir, `${kind}.html`);
    const pngPath = path.join(dir, `${kind}.png`);
    if (kind === "pricing" && competitorId === "replit") {
      fs.writeFileSync(htmlPath, "<html><body>pricing with no numbers</body></html>");
    } else if (kind === "pricing") {
      fs.writeFileSync(
        htmlPath,
        `<!-- briefloop-rendered-text\nPro plan $25 / month Pro tier\n--><html></html>`,
      );
    } else {
      fs.writeFileSync(htmlPath, "<html><body>home</body></html>");
    }
    fs.writeFileSync(pngPath, "png");
    return {
      captureId: `cap-${competitorId}-${kind}`,
      kind,
      requestedUrl: `https://${competitorId}.example/${kind}`,
      finalUrl: `https://${competitorId}.example/${kind}`,
      status: "ok",
      screenshotPath: pngPath,
      htmlPath,
      collectedAt: new Date().toISOString(),
      contentClass: "competitor_content" as const,
      renderedTextSample: "ok",
    };
  }),
}));

vi.mock("@/src/pricing-extraction/extract-pricing", () => ({
  extractVerifiedPricing: vi.fn(async (opts: { htmlPath: string; siteHook: string }) => {
    const { extractPricingFromDom } = await import("@/src/collectors/extract/dom-pricing");
    const { normalizePlanRow } = await import("@/src/core/pricing-normalize");
    const html = fs.readFileSync(opts.htmlPath, "utf8");
    const rows = extractPricingFromDom(html, opts.siteHook as "lovable");
    const verifiedPlans = rows.filter((p) => {
      const n = normalizePlanRow(p);
      return n.verified && n.price.kind === "known";
    });
    return {
      provider: "dom",
      verifiedPlans,
      rejected: [],
      coverageLimitations: verifiedPlans.length ? [] : ["no verified"],
    };
  }),
}));

describe("processRun partial status on unverified extraction", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
    vi.clearAllMocks();
  });

  it("marks run partial when a pricing page has zero verified rows", async () => {
    ({ cleanup } = useTempDb());
    const db = getDb();
    for (const id of ["lovable", "replit", "bolt"]) {
      db.prepare(`UPDATE competitors SET active = 1 WHERE id = ?`).run(id);
    }
    const runId = "run-partial-test-001";
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, frozen_config_json, queued_at)
       VALUES (?, 'manual', 'live', 'queued', '{}', datetime('now'))`,
    ).run(runId);

    const { processRun } = await import("@/src/worker/process-run");
    await processRun(runId);

    const row = db.prepare(`SELECT status FROM runs WHERE id = ?`).get(runId) as { status: string };
    expect(row.status).toBe("partial");

    const pres = db
      .prepare(`SELECT slide_model_path FROM presentations WHERE run_id = ?`)
      .get(runId) as { slide_model_path: string };
    const model = JSON.parse(fs.readFileSync(pres.slide_model_path, "utf8"));
    const replitPrice = model.slides.find(
      (s: { competitorId?: string; captureKind?: string }) =>
        s.competitorId === "replit" && s.captureKind === "pricing",
    );
    expect(replitPrice.pricingVerified).toBe(false);
    expect(replitPrice.freshnessLabel).toMatch(/could not be verified/i);
  });
});