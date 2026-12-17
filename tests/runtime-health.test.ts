import { afterEach, describe, expect, it } from "vitest";
import { touchProcessHeartbeat } from "@/src/runtime/process-heartbeat";
import { evaluateRuntimeHealth } from "@/src/runtime/runtime-health";
import { useTempDb } from "./helpers/temp-db";

describe("runtime health", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
    delete process.env.BRIEFLOOP_RUNTIME_HEALTH;
    delete process.env.NODE_ENV;
  });

  it("requires worker and scheduler heartbeats in production mode", () => {
    ({ cleanup } = useTempDb());
    process.env.NODE_ENV = "production";
    expect(evaluateRuntimeHealth().ok).toBe(false);

    touchProcessHeartbeat("worker");
    expect(evaluateRuntimeHealth().ok).toBe(false);

    touchProcessHeartbeat("scheduler");
    expect(evaluateRuntimeHealth().ok).toBe(true);
  });

  it("skips process checks when BRIEFLOOP_RUNTIME_HEALTH=0", () => {
    ({ cleanup } = useTempDb());
    process.env.NODE_ENV = "production";
    process.env.BRIEFLOOP_RUNTIME_HEALTH = "0";
    expect(evaluateRuntimeHealth().ok).toBe(true);
    expect(evaluateRuntimeHealth().persistentStorage).toBe(true);
  });
});