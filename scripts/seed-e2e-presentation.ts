#!/usr/bin/env tsx
/**
 * Deterministic E2E fixtures in the app DB + artifact paths (tagged e2e:true, excluded from baselines).
 */
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getArtifactRoot, getDb, ensureArtifactRoot } from "@/src/storage/db";
import type { CaptureStatus, SlideDefinition, SlideModel } from "@/src/presentation/slide-model";
import { writePptx } from "@/src/presentation/export-pptx";

const IDS = {
  manualPresentation: "e2e00001-manual-briefing",
  manualRun: "e2e00001-manual-run-00001",
  scheduledPresentation: "e2e00002-scheduled-brief",
  scheduledRun: "e2e00002-scheduled-run-01",
  stalePresentation: "e2e00003-stale-briefing",
  staleRun: "e2e00003-stale-run-00001",
  failedRun: "e2e00004-failed-run-0001",
} as const;

function e2eFixtureScreenshotsRoot(): string {
  if (process.env.BRIEFLOOP_E2E_FIXTURE_ROOT) {
    return path.resolve(process.env.BRIEFLOOP_E2E_FIXTURE_ROOT);
  }
  const mounted = "/e2e-fixtures/screenshots";
  if (fs.existsSync(mounted)) return mounted;
  return path.join(process.cwd(), "e2e/fixtures/screenshots");
}

const CAPTURE_FILES: Record<string, { home?: string; pricing?: string }> = {
  lovable: { home: "lovable-home.png", pricing: "lovable-pricing.png" },
  replit: { home: "replit-home.png", pricing: "replit-pricing.png" },
  bolt: { home: "bolt-home.png", pricing: "bolt-pricing.png" },
};

function attachRunCaptures(runId: string, model: SlideModel): SlideModel {
  const db = getDb();
  db.prepare(`DELETE FROM captures WHERE run_id = ?`).run(runId);
  const artifactDir = path.join(getArtifactRoot(), runId, "captures");
  fs.mkdirSync(artifactDir, { recursive: true });

  for (const slide of model.slides) {
    if (slide.type !== "competitor") continue;
    if (slide.status === "unavailable" || slide.status === "failed") continue;
    const fileName = CAPTURE_FILES[slide.competitorId]?.[slide.captureKind];
    if (!fileName) continue;
    const srcAbs = path.join(e2eFixtureScreenshotsRoot(), fileName);
    if (!fs.existsSync(srcAbs)) {
      if (process.env.BRIEFLOOP_E2E_SEED === "1") {
        console.warn(
          `[e2e seed] missing fixture PNG (slide will use unavailable path): ${srcAbs}`,
        );
      }
      continue;
    }
    const dest = path.join(artifactDir, `${slide.competitorId}-${slide.captureKind}.png`);
    fs.copyFileSync(srcAbs, dest);
    slide.imagePath = dest;
    db.prepare(
      `INSERT INTO captures (id, run_id, competitor_id, kind, requested_url, final_url, status, screenshot_path, html_path, collected_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
    ).run(
      slide.captureId,
      runId,
      slide.competitorId,
      slide.captureKind,
      slide.requestedUrl,
      slide.sourceUrl,
      slide.status === "stale" ? "ok" : "ok",
      dest,
      slide.capturedAt,
    );
  }
  return model;
}

function sevenSlideModel(runId: string, opts: { staleBolt?: boolean; baselineStatus?: string }): SlideModel {
  const mkComp = (
    id: string,
    name: string,
    kind: "home" | "pricing",
    status: CaptureStatus,
  ): SlideDefinition => ({
    type: "competitor",
    competitorId: id,
    competitorName: name,
    captureKind: kind,
    imagePath: "",
    captureId: `e2e-${runId.slice(0, 12)}-${id}-${kind}`,
    capturedAt: "2026-12-15T12:00:00.000Z",
    plans:
      kind === "pricing" && status === "ok"
        ? [
            {
              planKey: "pro",
              planName: "Pro",
              amountText: "$25",
              currency: "USD",
              interval: "monthly",
              evidenceSnippet: "Pro plan $25/month (E2E fixture)",
            },
          ]
        : [],
    sourceUrl: `https://${id}.example/pricing`,
    requestedUrl: `https://${id}.example/pricing`,
    status,
    freshnessLabel:
      status === "stale"
        ? "Stale fallback from 2026-12-01T08:00:00.000Z"
        : status === "unavailable"
          ? "Source unavailable — no verified fallback"
          : undefined,
    pricingVerified: kind === "pricing" && status === "ok",
  });

  const competitors = ["lovable", "replit", "bolt"] as const;
  const compSlides: SlideDefinition[] = [];
  for (const id of competitors) {
    compSlides.push(mkComp(id, id.charAt(0).toUpperCase() + id.slice(1), "home", "ok"));
    let pricingStatus: CaptureStatus = "ok";
    if (opts.staleBolt && id === "bolt") pricingStatus = "stale";
    if (id === "replit") pricingStatus = "unavailable";
    compSlides.push(
      mkComp(id, id.charAt(0).toUpperCase() + id.slice(1), "pricing", pricingStatus),
    );
  }

  return {
    runId,
    title: "E2E fixture briefing",
    createdAt: "2026-12-15T12:00:00.000Z",
    evidenceMode: "controlled",
    slides: [
      {
        type: "summary",
        title: "E2E fixture briefing",
        generatedAt: "2026-12-15T12:00:00.000Z",
        comparisonPeriod: "Controlled E2E fixture — not a live market event",
        baselineRunId: null,
        baselineStatus: (opts.baselineStatus as "first_run") ?? "first_run",
        findings: [],
        noVerifiedChanges:
          (opts.baselineStatus as string) === "comparable" ? true : false,
        partialWarning: opts.staleBolt ? "Pricing capture failed for Bolt" : undefined,
      },
      ...compSlides,
    ],
  };
}

async function writeDeck(
  runId: string,
  model: SlideModel,
): Promise<{ modelPath: string; pptxPath: string }> {
  const dir = path.join(getArtifactRoot(), runId);
  fs.mkdirSync(dir, { recursive: true });
  const modelPath = path.join(dir, "slide-model.json");
  fs.writeFileSync(modelPath, JSON.stringify(model, null, 2));
  const pptxPath = path.join(dir, "briefloop-briefing.pptx");
  await writePptx(model, pptxPath);
  return { modelPath, pptxPath };
}

function upsertRun(
  id: string,
  trigger: "manual" | "scheduled",
  mode: string,
  status: string,
  extra: { scheduled_slot_key?: string | null },
): void {
  const db = getDb();
  const frozen = JSON.stringify({ e2e: true, competitors: ["lovable", "replit", "bolt"] });
  db.prepare(`DELETE FROM presentations WHERE run_id = ?`).run(id);
  db.prepare(`DELETE FROM captures WHERE run_id = ?`).run(id);
  db.prepare(`DELETE FROM job_queue WHERE run_id = ?`).run(id);
  db.prepare(`DELETE FROM run_events WHERE run_id = ?`).run(id);
  db.prepare(`DELETE FROM scheduled_executions WHERE run_id = ?`).run(id);
  db.prepare(`DELETE FROM runs WHERE id = ?`).run(id);
  db.prepare(
    `INSERT INTO runs (id, trigger, mode, status, frozen_config_json, scheduled_slot_key, queued_at, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now', '-1 hour'), datetime('now'))`,
  ).run(id, trigger, mode, status, frozen, extra.scheduled_slot_key ?? null);
}

function upsertPresentation(
  id: string,
  runId: string,
  kind: string,
  modelPath: string,
  pptxPath: string,
): void {
  getDb()
    .prepare(
      `INSERT INTO presentations (id, run_id, title, kind, slide_model_path, pptx_path)
       VALUES (?, ?, 'E2E fixture briefing', ?, ?, ?)`,
    )
    .run(id, runId, kind, modelPath, pptxPath);
}

async function persistRunDeck(
  runId: string,
  presentationId: string,
  kind: string,
  model: SlideModel,
  trigger: "manual" | "scheduled",
  status: string,
  extra: { scheduled_slot_key?: string | null } = {},
): Promise<void> {
  upsertRun(runId, trigger, "live", status, extra);
  const enriched = attachRunCaptures(runId, model);
  const { modelPath, pptxPath } = await writeDeck(runId, enriched);
  fs.writeFileSync(modelPath, JSON.stringify(enriched, null, 2));
  upsertPresentation(presentationId, runId, kind, modelPath, pptxPath);
}

export async function seedE2ePresentations(): Promise<typeof IDS> {
  ensureArtifactRoot();
  await persistRunDeck(
    IDS.manualRun,
    IDS.manualPresentation,
    "manual",
    sevenSlideModel(IDS.manualRun, {}),
    "manual",
    "completed",
  );

  await persistRunDeck(
    IDS.staleRun,
    IDS.stalePresentation,
    "manual",
    sevenSlideModel(IDS.staleRun, { staleBolt: true, baselineStatus: "first_run" }),
    "manual",
    "partial",
  );

  await persistRunDeck(
    IDS.scheduledRun,
    IDS.scheduledPresentation,
    "scheduled",
    sevenSlideModel(IDS.scheduledRun, {}),
    "scheduled",
    "partial",
    { scheduled_slot_key: "2026-12-08T07:00:Asia/Jerusalem" },
  );

  const db = getDb();
  const failedId = IDS.failedRun;
  db.prepare(`DELETE FROM presentations WHERE run_id = ?`).run(failedId);
  db.prepare(`DELETE FROM captures WHERE run_id = ?`).run(failedId);
  db.prepare(`DELETE FROM job_queue WHERE run_id = ?`).run(failedId);
  db.prepare(`DELETE FROM run_events WHERE run_id = ?`).run(failedId);
  db.prepare(`DELETE FROM scheduled_executions WHERE run_id = ?`).run(failedId);
  db.prepare(`DELETE FROM runs WHERE id = ?`).run(failedId);
  db.prepare(
    `INSERT INTO runs (id, trigger, mode, status, frozen_config_json, queued_at, completed_at)
     VALUES (?, 'manual', 'live', 'failed', ?, datetime('now', '-2 hours'), datetime('now', '-2 hours'))`,
  ).run(IDS.failedRun, JSON.stringify({ e2e: true, competitors: ["lovable", "replit", "bolt"] }));

  const outFile = path.join(process.cwd(), "e2e/fixtures/e2e-ids.json");
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(IDS, null, 2));
  return IDS;
}

const invokedAsScript = process.argv[1]?.replace(/\\/g, "/").includes("seed-e2e-presentation");
if (invokedAsScript || process.env.BRIEFLOOP_E2E_SEED === "1") {
  seedE2ePresentations()
    .then(() => {
      console.log("E2E seed ok", IDS);
    })
    .catch((err: unknown) => {
      console.error(err);
      process.exitCode = 1;
    });
}