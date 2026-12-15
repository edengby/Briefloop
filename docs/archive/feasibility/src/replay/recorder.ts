import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { PATHS } from "../paths.js";

export interface RecordedHttp {
  url: string;
  finalUrl: string;
  status: number;
  bodyPath: string;
  bodyHash: string;
  recordedAt: string;
}

export function recordHttpResponse(runId: string, key: string, data: RecordedHttp): void {
  const dir = join(PATHS.replay, runId, "http");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${safeKey(key)}.json`), JSON.stringify(data, null, 2));
}

export function saveHttpBody(runId: string, key: string, html: string): string {
  const dir = join(PATHS.replay, runId, "http-bodies");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${safeKey(key)}.html`);
  writeFileSync(file, html, "utf-8");
  return file;
}

export function hashBody(html: string): string {
  return createHash("sha256").update(html).digest("hex");
}

export function loadRecordedHttp(runId: string, key: string): RecordedHttp | null {
  const file = join(PATHS.replay, runId, "http", `${safeKey(key)}.json`);
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, "utf-8")) as RecordedHttp;
}

export function loadReplayHtml(runId: string, key: string): string | null {
  const meta = loadRecordedHttp(runId, key);
  if (!meta) return null;
  if (!existsSync(meta.bodyPath)) return null;
  return readFileSync(meta.bodyPath, "utf-8");
}

function safeKey(key: string): string {
  return createHash("md5").update(key).digest("hex");
}

export interface RunManifest {
  runId: string;
  recordedAt: string;
  mode: "live";
  competitors: string[];
  llmCostUsd: number | null;
}

export function writeRunManifest(manifest: RunManifest): void {
  const dir = join(PATHS.replay, manifest.runId);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
}