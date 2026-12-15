import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { collectPage } from "@/src/collectors/live-collector";
import {
  extractPricingFromDom,
  type SiteHook,
} from "@/src/collectors/extract/dom-pricing";
import { writePptx } from "@/src/presentation/export-pptx";
import type { PricingPlanRow } from "@/src/core/pricing";
import type { SlideDefinition, SlideModel } from "@/src/presentation/slide-model";
import { TIDEMARK_CONFIG } from "@/src/config";
import { getArtifactRoot, getDb } from "@/src/storage/db";

type CompetitorRow = {
  id: string;
  name: string;
  homepage_url: string;
  pricing_url: string;
};

function siteHookFor(id: string): SiteHook {
  if (id === "lovable" || id === "replit" || id === "bolt") return id;
  return "generic";
}

function persistCapture(
  runId: string,
  competitorId: string,
  cap: Awaited<ReturnType<typeof collectPage>>,
): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO captures (id, run_id, competitor_id, kind, requested_url, final_url, status, screenshot_path, html_path, failure_code, collected_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    cap.captureId,
    runId,
    competitorId,
    cap.kind === "home" ? "home" : "pricing",
    cap.requestedUrl,
    cap.finalUrl,
    cap.status,
    cap.screenshotPath,
    cap.htmlPath,
    cap.failureCode ?? null,
    cap.collectedAt,
  );
}

export async function processManualRun(runId: string): Promise<void> {
  const db = getDb();
  const competitors = db
    .prepare(
      `SELECT id, name, homepage_url, pricing_url FROM competitors WHERE active = 1
       ORDER BY CASE id WHEN 'lovable' THEN 1 WHEN 'replit' THEN 2 WHEN 'bolt' THEN 3 ELSE 9 END`,
    )
    .all() as CompetitorRow[];

  if (competitors.length === 0) {
    throw new Error("No active competitors configured");
  }

  const slideCompetitors: SlideDefinition[] = [];
  const generatedAt = new Date().toISOString();

  for (const competitor of competitors) {
    const home = await collectPage(runId, competitor.id, "home", competitor.homepage_url);
    const pricing = await collectPage(
      runId,
      competitor.id,
      "pricing",
      competitor.pricing_url,
    );
    persistCapture(runId, competitor.id, home);
    persistCapture(runId, competitor.id, pricing);

    let plans: PricingPlanRow[] = [];
    if (pricing.status === "ok" && pricing.htmlPath) {
      const html = fs.readFileSync(pricing.htmlPath, "utf8");
      plans = extractPricingFromDom(html, siteHookFor(competitor.id));
    }

    slideCompetitors.push(
      {
        type: "competitor",
        competitorId: competitor.id,
        competitorName: competitor.name,
        captureKind: "home",
        imagePath: home.screenshotPath,
        captureId: home.captureId,
        capturedAt: home.collectedAt,
        plans: [],
        sourceUrl: home.finalUrl,
        requestedUrl: home.requestedUrl,
        status: home.status,
      },
      {
        type: "competitor",
        competitorId: competitor.id,
        competitorName: competitor.name,
        captureKind: "pricing",
        imagePath: pricing.screenshotPath,
        captureId: pricing.captureId,
        capturedAt: pricing.collectedAt,
        plans,
        sourceUrl: pricing.finalUrl,
        requestedUrl: pricing.requestedUrl,
        status: pricing.status,
      },
    );
  }

  const names = competitors.map((c) => c.name).join(", ");
  const model: SlideModel = {
    runId,
    title: `${TIDEMARK_CONFIG.productName} — weekly briefing`,
    createdAt: generatedAt,
    slides: [
      {
        type: "title",
        title: TIDEMARK_CONFIG.productName,
        subtitle: `${names} — ${TIDEMARK_CONFIG.tagline}`,
        generatedAt,
      },
      ...slideCompetitors,
    ],
  };

  const artifactRoot = getArtifactRoot();
  const modelPath = path.join(artifactRoot, runId, "slide-model.json");
  const pptxPath = path.join(artifactRoot, runId, "briefloop-briefing.pptx");
  fs.mkdirSync(path.dirname(modelPath), { recursive: true });
  fs.writeFileSync(modelPath, JSON.stringify(model, null, 2), "utf8");
  await writePptx(model, pptxPath);

  const presentationId = randomUUID();
  db.prepare(
    `INSERT INTO presentations (id, run_id, title, kind, slide_model_path, pptx_path)
     VALUES (?, ?, ?, 'manual', ?, ?)`,
  ).run(presentationId, runId, model.title, modelPath, pptxPath);

  db.prepare(
    `UPDATE runs SET result_path = ?, deck_path = ?, status = 'completed', frozen_config_json = ? WHERE id = ?`,
  ).run(
    modelPath,
    pptxPath,
    JSON.stringify({ competitors: competitors.map((c) => c.id) }),
    runId,
  );
}