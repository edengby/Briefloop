#!/usr/bin/env tsx
/**
 * Deterministic E2E fixtures in the app DB + artifact paths (tagged e2e:true, excluded from baselines).
 */
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getArtifactRoot, getDb, ensureArtifactRoot } from "@/src/storage/db";
import type { CaptureStatus, SlideDefinition, SlideModel } from "@/src/presentation/slide-model";

const IDS = {
  manualPresentation: "e2e00001-manual-briefing",
  manualRun: "e2e00001-manual-run-00001",
  scheduledPresentation: "e2e00002-scheduled-brief",
  scheduledRun: "e2e00002-scheduled-run-01",
  stalePresentation: "e2e00003-stale-briefing",
  staleRun: "e2e00003-stale-run-00001",
} as const;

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
    captureId: `e2e-${id}-${kind}`,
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
        noVerifiedChanges: true,
        partialWarning: opts.staleBolt ? "Pricing capture failed for Bolt" : undefined,
      },
      ...compSlides,
    ],
  };
}

function writeDeck(runId: string, model: SlideModel): { modelPath: string; pptxPath: string } {
  const dir = path.join(getArtifactRoot(), runId);
  fs.mkdirSync(dir, { recursive: true });
  const modelPath = path.join(dir, "slide-model.json");
  fs.writeFileSync(modelPath, JSON.stringify(model, null, 2));
  const pptxSrc = path.join(process.cwd(), "docs/verification/scenarios/scenario-a-briefing.pptx");
  const pptxPath = path.join(dir, "briefloop-briefing.pptx");
  if (fs.existsSync(pptxSrc)) fs.copyFileSync(pptxSrc, pptxPath);
  else fs.writeFileSync(pptxPath, Buffer.from("PK")); // minimal placeholder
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

export function seedE2ePresentations(): typeof IDS {
  ensureArtifactRoot();
  const manualModel = sevenSlideModel(IDS.manualRun, {});
  const { modelPath: mPath, pptxPath: mPptx } = writeDeck(IDS.manualRun, manualModel);
  upsertRun(IDS.manualRun, "manual", "live", "completed", {});
  upsertPresentation(IDS.manualPresentation, IDS.manualRun, "manual", mPath, mPptx);

  const staleModel = sevenSlideModel(IDS.staleRun, { staleBolt: true, baselineStatus: "first_run" });
  const { modelPath: sPath, pptxPath: sPptx } = writeDeck(IDS.staleRun, staleModel);
  upsertRun(IDS.staleRun, "manual", "live", "partial", {});
  upsertPresentation(IDS.stalePresentation, IDS.staleRun, "manual", sPath, sPptx);

  const schedModel = sevenSlideModel(IDS.scheduledRun, {});
  const { modelPath: cPath, pptxPath: cPptx } = writeDeck(IDS.scheduledRun, schedModel);
  upsertRun(IDS.scheduledRun, "scheduled", "live", "partial", {
    scheduled_slot_key: "2026-12-08T07:00:Asia/Jerusalem",
  });
  upsertPresentation(IDS.scheduledPresentation, IDS.scheduledRun, "scheduled", cPath, cPptx);

  const outFile = path.join(process.cwd(), "e2e/fixtures/e2e-ids.json");
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(IDS, null, 2));
  return IDS;
}

const invokedAsScript = process.argv[1]?.replace(/\\/g, "/").includes("seed-e2e-presentation");
if (invokedAsScript || process.env.BRIEFLOOP_E2E_SEED === "1") {
  seedE2ePresentations();
  console.log("E2E seed ok", IDS);
}