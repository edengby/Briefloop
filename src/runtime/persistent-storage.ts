import fs from "node:fs";
import path from "node:path";
import { getArtifactRoot, getDatabasePath } from "@/src/storage/db";

const DATA_MOUNT_PREFIX = "/data";

export type PersistentStorageReport = {
  ok: boolean;
  railwayHosted: boolean;
  databasePathAbsolute: string;
  artifactRootAbsolute: string;
  dataDirectoryMounted: boolean;
  issues: string[];
};

function isRailwayHosted(): boolean {
  return Boolean(
    process.env.RAILWAY_ENVIRONMENT_ID ??
      process.env.RAILWAY_PROJECT_ID ??
      process.env.RAILWAY_SERVICE_ID,
  );
}

/** True when /data appears as a mount point (persistent volume), not only a directory on the image layer. */
export function isDataDirectoryMounted(mountsText = readProcMounts()): boolean {
  if (!mountsText) return false;
  for (const line of mountsText.split("\n")) {
    if (/\s\/data\s/.test(line)) return true;
  }
  return false;
}

function readProcMounts(): string | null {
  try {
    return fs.readFileSync("/proc/mounts", "utf8");
  } catch {
    return null;
  }
}

function requiresPersistentVolume(): boolean {
  if (process.env.BRIEFLOOP_REQUIRE_PERSISTENT_VOLUME === "0") return false;
  if (process.env.BRIEFLOOP_REQUIRE_PERSISTENT_VOLUME === "1") return true;
  return isRailwayHosted() && process.env.NODE_ENV === "production";
}

export function evaluatePersistentStorage(): PersistentStorageReport {
  const railwayHosted = isRailwayHosted();
  const databasePathAbsolute = path.resolve(getDatabasePath());
  const artifactRootAbsolute = path.resolve(getArtifactRoot());
  const dataDirectoryMounted = isDataDirectoryMounted();
  const issues: string[] = [];

  if (requiresPersistentVolume()) {
    if (!databasePathAbsolute.startsWith(`${DATA_MOUNT_PREFIX}/`)) {
      issues.push(
        "DATABASE_PATH must be an absolute path under /data on Railway production (ephemeral ./data loses history on redeploy)",
      );
    }
    if (!artifactRootAbsolute.startsWith(`${DATA_MOUNT_PREFIX}/`)) {
      issues.push(
        "ARTIFACT_ROOT must be an absolute path under /data on Railway production",
      );
    }
    if (!dataDirectoryMounted) {
      issues.push(
        "No persistent volume mount at /data — attach a Railway volume before running production traffic",
      );
    }
  }

  return {
    ok: issues.length === 0,
    railwayHosted,
    databasePathAbsolute,
    artifactRootAbsolute,
    dataDirectoryMounted,
    issues,
  };
}

export function assertPersistentStorageConfigured(): void {
  const report = evaluatePersistentStorage();
  if (report.ok) return;
  const detail = report.issues.join("; ");
  console.error(`[briefloop:storage] misconfiguration: ${detail}`);
  throw new Error(`Briefloop persistent storage check failed: ${detail}`);
}

export function logPersistentStorageStartup(): void {
  const report = evaluatePersistentStorage();
  const mounted = report.dataDirectoryMounted ? "mounted" : "not-mounted";
  console.info(
    `[briefloop:storage] db=${report.databasePathAbsolute} artifacts=${report.artifactRootAbsolute} volume=${mounted}`,
  );
  for (const issue of report.issues) {
    console.error(`[briefloop:storage] ${issue}`);
  }
}