#!/usr/bin/env tsx
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { FIRECRAWL_PINNED_TAG } from "../config.js";

const evalRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function sh(cmd: string, args: string[]) {
  const r = spawnSync(cmd, args, { encoding: "utf8" });
  return (r.stdout || r.stderr || "").trim();
}

const localVer = sh("firecrawl-local", ["--version"]) || sh(path.join(process.env.USERPROFILE ?? "", ".cargo", "bin", "firecrawl-local.exe"), ["--version"]);

const meta = {
  recordedAt: new Date().toISOString(),
  host: { platform: os.platform(), release: os.release(), cpus: os.cpus().length, ramGb: Math.round(os.totalmem() / 1024 / 1024 / 1024) },
  firecrawl: {
    localBinaryVersion: localVer,
    dockerPinnedTag: FIRECRAWL_PINNED_TAG,
    vendorPath: path.join(evalRoot, "vendor", "firecrawl"),
    vendorPresent: fs.existsSync(path.join(evalRoot, "vendor", "firecrawl", "docker-compose.yaml")),
  },
  policy: {
    firecrawlCloud: "off",
    externalApiKeys: false,
    paidProxies: false,
    llmExtraction: false,
  },
};

fs.mkdirSync(path.join(evalRoot, "results"), { recursive: true });
fs.writeFileSync(path.join(evalRoot, "results", "deployment-metadata.json"), JSON.stringify(meta, null, 2), "utf8");
console.log("Wrote deployment-metadata.json");