import { afterEach, describe, expect, it } from "vitest";
import { getDb } from "@/src/storage/db";
import { renewSchedulerLeadership } from "@/src/worker/scheduler-leadership";
import { useTempDb } from "./helpers/temp-db";

describe("scheduler leadership", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
    delete process.env.BRIEFLOOP_SCHEDULER_HOLDER_ID;
  });

  it("allows a single leader and blocks a second holder", () => {
    ({ cleanup } = useTempDb());
    process.env.BRIEFLOOP_SCHEDULER_HOLDER_ID = "leader-a";
    expect(renewSchedulerLeadership()).toBe(true);
    expect(renewSchedulerLeadership()).toBe(true);

    process.env.BRIEFLOOP_SCHEDULER_HOLDER_ID = "leader-b";
    expect(renewSchedulerLeadership()).toBe(false);

    const row = getDb()
      .prepare(`SELECT holder_id FROM scheduler_leadership WHERE id = 1`)
      .get() as { holder_id: string };
    expect(row.holder_id).toBe("leader-a");
  });

  it("transfers leadership after lease expiry", () => {
    ({ cleanup } = useTempDb());
    process.env.BRIEFLOOP_SCHEDULER_LEASE_SECONDS = "1";
    process.env.BRIEFLOOP_SCHEDULER_HOLDER_ID = "leader-a";
    expect(renewSchedulerLeadership()).toBe(true);

    const past = new Date(Date.now() - 5_000);
    getDb()
      .prepare(`UPDATE scheduler_leadership SET lease_until = ? WHERE id = 1`)
      .run(past.toISOString());

    process.env.BRIEFLOOP_SCHEDULER_HOLDER_ID = "leader-b";
    expect(renewSchedulerLeadership()).toBe(true);
  });
});