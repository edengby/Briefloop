import { afterEach, describe, expect, it } from "vitest";
import { getDb } from "@/src/storage/db";
import {
  collectPageWithTimeout,
  requestRunCancel,
  RunCancelledError,
} from "@/src/worker/run-control";
import { useTempDb } from "./helpers/temp-db";

describe("run cancel during collect", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
  });

  it("rejects in-flight collect when cancel_requested is set", async () => {
    ({ cleanup } = useTempDb());
    const db = getDb();
    const runId = "cancel-test-run";
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, frozen_config_json) VALUES (?, 'manual', 'live', 'running', '{}')`,
    ).run(runId);

    const slow = collectPageWithTimeout(
      () => new Promise<string>((resolve) => setTimeout(() => resolve("done"), 8_000)),
      { runId, timeoutMs: 30_000 },
    );

    await new Promise((r) => setTimeout(r, 50));
    requestRunCancel(runId);
    await expect(slow).rejects.toBeInstanceOf(RunCancelledError);
  });
});