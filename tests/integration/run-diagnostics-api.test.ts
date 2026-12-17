import { afterEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { GET } from "@/app/api/runs/[runId]/diagnostics/route";
import * as auth from "@/src/lib/auth";
import { getDb } from "@/src/storage/db";
import { logRunEvent } from "@/src/storage/run-log";
import { useTempDb } from "../helpers/temp-db";

describe("GET /api/runs/[runId]/diagnostics", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
    vi.restoreAllMocks();
  });

  it("returns pricing extraction event details when authenticated", async () => {
    ({ cleanup } = useTempDb());
    vi.spyOn(auth, "isAuthenticated").mockResolvedValue(true);
    const db = getDb();
    const runId = randomUUID();
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, frozen_config_json) VALUES (?, 'manual', 'live', 'completed', '{}')`,
    ).run(runId);
    logRunEvent(runId, "warn", "Pricing extraction: Bolt", {
      verifiedPlanCount: 0,
      rejected: [{ reason: "model evidence quote not found in capture", planName: "Pro" }],
    });

    const res = await GET(new Request(`http://127.0.0.1/api/runs/${runId}/diagnostics`), {
      params: Promise.resolve({ runId }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { pricingExtractions: { detail: { rejected: unknown[] } }[] };
    expect(body.pricingExtractions).toHaveLength(1);
    expect(body.pricingExtractions[0]?.detail.rejected).toHaveLength(1);
  });
});