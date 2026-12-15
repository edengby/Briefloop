import { afterEach, describe, expect, it } from "vitest";
import { getDb } from "@/src/storage/db";
import { maybeEnqueueScheduledRun } from "@/src/worker/scheduler";
import { useTempDb } from "../helpers/temp-db";

describe("scheduler idempotency (T11)", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
    delete process.env.BRIEFLOOP_SCHEDULE_DEMO_MINUTES;
    delete process.env.BRIEFLOOP_SCHEDULER_BOOT_AT;
  });

  it("enqueues once per demo slot", () => {
    ({ cleanup } = useTempDb());
    const now = new Date();
    process.env.BRIEFLOOP_SCHEDULER_BOOT_AT = new Date(now.getTime() - 90_000).toISOString();
    process.env.BRIEFLOOP_SCHEDULE_DEMO_MINUTES = "1";
    const first = maybeEnqueueScheduledRun(now);
    const second = maybeEnqueueScheduledRun(now);
    expect(first).toBeTruthy();
    expect(second).toBeNull();
    const db = getDb();
    const count = db.prepare(`SELECT COUNT(*) AS c FROM scheduled_executions`).get() as { c: number };
    expect(count.c).toBe(1);
  });
});