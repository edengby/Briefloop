import { afterEach, describe, expect, it } from "vitest";
import {
  evaluatePersistentStorage,
  isDataDirectoryMounted,
} from "@/src/runtime/persistent-storage";

describe("persistent storage guard", () => {
  const envKeys = [
    "RAILWAY_ENVIRONMENT_ID",
    "DATABASE_PATH",
    "ARTIFACT_ROOT",
    "NODE_ENV",
    "BRIEFLOOP_REQUIRE_PERSISTENT_VOLUME",
  ] as const;
  const saved: Record<string, string | undefined> = {};

  afterEach(() => {
    for (const key of envKeys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  function stashEnv(): void {
    for (const key of envKeys) {
      saved[key] = process.env[key];
    }
  }

  it("detects /data mount lines in proc/mounts text", () => {
    const sample = "volume /dev/sda1 /data ext4 rw 0 0\nnone /app tmpfs rw 0 0\n";
    expect(isDataDirectoryMounted(sample)).toBe(true);
    expect(isDataDirectoryMounted("none /app tmpfs rw 0 0\n")).toBe(false);
  });

  it("requires /data paths and a volume mount on Railway production", () => {
    stashEnv();
    process.env.NODE_ENV = "production";
    process.env.RAILWAY_ENVIRONMENT_ID = "env-test";
    process.env.DATABASE_PATH = "./data/monday-brief.db";
    process.env.ARTIFACT_ROOT = "./data/artifacts";

    const report = evaluatePersistentStorage();
    expect(report.ok).toBe(false);
    expect(report.issues.some((i) => i.includes("DATABASE_PATH"))).toBe(true);
    expect(report.issues.some((i) => i.includes("volume mount"))).toBe(true);
  });

  it("accepts absolute /data paths when persistent volume is not required", () => {
    stashEnv();
    process.env.NODE_ENV = "development";
    delete process.env.RAILWAY_ENVIRONMENT_ID;
    process.env.DATABASE_PATH = "/data/monday-brief.db";
    process.env.ARTIFACT_ROOT = "/data/artifacts";

    const report = evaluatePersistentStorage();
    expect(report.ok).toBe(true);
    expect(report.issues).toHaveLength(0);
  });
});