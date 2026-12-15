import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export const PATHS = {
  root: ROOT,
  artifacts: join(ROOT, "artifacts"),
  screenshots: join(ROOT, "artifacts", "screenshots"),
  raw: join(ROOT, "artifacts", "raw"),
  normalized: join(ROOT, "artifacts", "normalized"),
  presentations: join(ROOT, "artifacts", "presentations"),
  replay: join(ROOT, "artifacts", "replay"),
  results: join(ROOT, "results"),
  tests: join(ROOT, "tests"),
};

export function ensureDir(path: string): void {
  mkdirSync(path, { recursive: true });
}

export function ensureArtifactDirs(): void {
  for (const key of Object.keys(PATHS) as (keyof typeof PATHS)[]) {
    if (key === "root" || key === "tests") continue;
    ensureDir(PATHS[key]);
  }
}