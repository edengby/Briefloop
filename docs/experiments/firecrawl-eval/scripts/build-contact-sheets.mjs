#!/usr/bin/env node
/**
 * Build Playwright vs Firecrawl contact sheets per target page (ImageMagick montage when available).
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const evalRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const artifactsRoot = path.join(evalRoot, "artifacts");
const outDir = path.join(evalRoot, "artifacts", "contact-sheets");

function latestRunDir() {
  if (!fs.existsSync(artifactsRoot)) return null;
  const dirs = fs
    .readdirSync(artifactsRoot)
    .filter((d) => d !== "contact-sheets" && d !== "_tmp-runs")
    .map((d) => ({ d, m: fs.statSync(path.join(artifactsRoot, d)).mtimeMs }))
    .sort((a, b) => b.m - a.m);
  return dirs[0] ? path.join(artifactsRoot, dirs[0].d) : null;
}

function findScreenshot(dir, kind) {
  if (!fs.existsSync(dir)) return null;
  const names = fs.readdirSync(dir);
  const preferred = names.find((n) => n.includes(kind) && n.endsWith(".png") && !n.includes("full"));
  return preferred ? path.join(dir, preferred) : null;
}

function montage(output, files) {
  const existing = files.filter((f) => f && fs.existsSync(f));
  if (existing.length === 0) return false;
  const magick = spawnSync(
    "magick",
    ["montage", ...existing, "-tile", "2x1", "-geometry", "640x360+12+12", "-background", "#FBFAF8", output],
    { encoding: "utf8" },
  );
  if (magick.status === 0) return true;
  const convert = spawnSync(
    "convert",
    existing.flatMap((f) => [f]).concat(["+append", output]),
    { encoding: "utf8" },
  );
  return convert.status === 0;
}

const runDir = latestRunDir();
if (!runDir) {
  console.warn("No artifact run directory found; skip contact sheets.");
  process.exit(0);
}

fs.mkdirSync(outDir, { recursive: true });
const round1 = path.join(runDir, "round-1");
const pairs = [
  ["lovable", "home"],
  ["lovable", "pricing"],
  ["replit", "home"],
  ["replit", "pricing"],
  ["bolt", "home"],
  ["bolt", "pricing"],
];

for (const [competitor, kind] of pairs) {
  const pw = findScreenshot(path.join(round1, "playwright", competitor), kind);
  const fcLocal = findScreenshot(path.join(round1, "firecrawl-local", competitor), kind);
  const fcDocker = findScreenshot(path.join(round1, "firecrawl-docker", competitor), kind);
  const fc = fcLocal ?? fcDocker;
  const out = path.join(outDir, `${competitor}-${kind}-playwright-vs-firecrawl.png`);
  const ok = montage(out, [pw, fc]);
  console.log(ok ? `Wrote ${out}` : `Skipped ${out} (missing images or ImageMagick)`);
}

const all = [];
for (const [competitor, kind] of pairs) {
  const p = path.join(outDir, `${competitor}-${kind}-playwright-vs-firecrawl.png`);
  if (fs.existsSync(p)) all.push(p);
}
if (all.length > 0) {
  const master = path.join(outDir, "all-pages-contact-sheet.png");
  spawnSync(
    "magick",
    ["montage", ...all, "-tile", "3x2", "-geometry", "320x180+6+6", "-background", "#FBFAF8", master],
    { stdio: "inherit" },
  );
}