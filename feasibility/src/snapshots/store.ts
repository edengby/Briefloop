import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { PATHS, ensureDir } from "../paths.js";
import type { HomepageFields, PricingPlanRow } from "../schemas/pricing.js";

export interface SnapshotBundle {
  runId: string;
  competitorId: string;
  collectedAt: string;
  pricingUrl: string;
  homepageUrl: string;
  pricing: PricingPlanRow[];
  homepage: HomepageFields;
  pricingHtmlPath?: string;
  homepageHtmlPath?: string;
}

export function saveSnapshot(bundle: SnapshotBundle): string {
  const dir = join(PATHS.normalized, bundle.competitorId);
  ensureDir(dir);
  const file = join(dir, `${bundle.runId}.json`);
  writeFileSync(file, JSON.stringify(bundle, null, 2));
  return file;
}

export function listSnapshots(competitorId: string): string[] {
  const dir = join(PATHS.normalized, competitorId);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json") && f.startsWith("run-"))
    .sort();
}

export function loadSnapshot(competitorId: string, runId: string): SnapshotBundle | null {
  const file = join(PATHS.normalized, competitorId, `${runId}.json`);
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, "utf-8")) as SnapshotBundle;
}

export function loadLatestSnapshot(competitorId: string): SnapshotBundle | null {
  const files = listSnapshots(competitorId);
  if (!files.length) return null;
  const runId = files[files.length - 1].replace(".json", "");
  return loadSnapshot(competitorId, runId);
}