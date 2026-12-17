import { describe, expect, it } from "vitest";
import {
  computeChangeLabel,
  getComparisonRowsForSlide,
  plansAreComparable,
} from "@/src/core/pricing-comparison";
import { buildPricingComparisonRows } from "@/src/core/pricing-comparison-build";
import type { PricingPlanRow } from "@/src/core/pricing";
import { getDb, closeDb } from "@/src/storage/db";
import { runMigrations } from "@/src/storage/migrate";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach } from "vitest";

function plan(partial: Partial<PricingPlanRow> & Pick<PricingPlanRow, "planKey" | "planName">): PricingPlanRow {
  return {
    amountText: "$25",
    currency: "USD",
    interval: "monthly",
    evidenceSnippet: `${partial.planName} plan $25/month on official pricing page`,
    ...partial,
  };
}

describe("pricing comparison model", () => {
  it("computes increase, decrease, unchanged, zero baseline, and decimals", () => {
    expect(computeChangeLabel(25, 20, false)).toMatchObject({ label: "↓ 20%", direction: "decrease" });
    expect(computeChangeLabel(20, 25, false)).toMatchObject({ label: "↑ 25%", direction: "increase" });
    expect(computeChangeLabel(100, 100, false)).toMatchObject({ label: "No change", direction: "none" });
    expect(computeChangeLabel(0, 9, false)).toMatchObject({
      label: "First observation",
      direction: "missing_previous",
    });
    expect(computeChangeLabel(26.5, 26.05, false).label).toMatch(/↓/);
    expect(computeChangeLabel(25, 20, true)).toMatchObject({
      label: "Terms differ",
      direction: "terms_differ",
    });
  });

  it("rejects incomparable monthly vs annual and per-seat vs flat", () => {
    const monthly = plan({ planKey: "pro", planName: "Pro", interval: "monthly" });
    const annual = plan({ planKey: "pro", planName: "Pro", interval: "annual" });
    expect(plansAreComparable(monthly, annual)).toBe(false);
    const flat = plan({ planKey: "teams", planName: "Teams", billingBasis: "flat_monthly" });
    const seat = plan({ planKey: "teams", planName: "Teams", billingBasis: "per_seat" });
    expect(plansAreComparable(flat, seat)).toBe(false);
  });

  it("persists rows on slide and reuses them for web and pptx", () => {
    const rows = [
      {
        planKey: "pro",
        planName: "Pro",
        currentPriceText: "$29/mo",
        previousPriceText: "$25/mo",
        changeLabel: "↑ 16%",
        changeDirection: "increase" as const,
        currentCaptureId: "c1",
        currentObservedAt: "2026-12-07T08:00:00Z",
        currentSourceUrl: "https://lovable.dev/pricing",
      },
    ];
    const slide = {
      plans: [plan({ planKey: "pro", planName: "Pro", amountText: "$29" })],
      captureId: "c1",
      capturedAt: "2026-12-07T08:00:00Z",
      sourceUrl: "https://lovable.dev/pricing",
      comparisonRows: rows,
    };
    expect(getComparisonRowsForSlide(slide)).toEqual(rows);
  });
});

describe("pricing comparison history (sqlite)", () => {
  let tmp: string;

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bl-pricing-cmp-"));
    process.env.DB_PATH = path.join(tmp, "t.db");
    process.env.ARTIFACT_ROOT = path.join(tmp, "artifacts");
    runMigrations();
  });

  afterEach(() => {
    closeDb();
    delete process.env.DB_PATH;
    delete process.env.ARTIFACT_ROOT;
  });

  it("selects chronologically prior verified snapshot", () => {
    const db = getDb();
    const runId = randomUUID();
    const snapId = randomUUID();
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, queued_at) VALUES (?, 'monitoring', 'live', 'completed', '2026-12-06T07:00:00Z')`,
    ).run(runId);
    db.prepare(
      `INSERT INTO pricing_snapshots (id, monitoring_run_id, competitor_id, collected_at, collection_status, verification_status, pricing_json, capture_id, source_url)
       VALUES (?, ?, 'lovable', '2026-12-06T08:00:00Z', 'ok', 'verified', ?, 'cap-old', 'https://lovable.dev/pricing')`,
    ).run(
      snapId,
      runId,
      JSON.stringify([plan({ planKey: "pro", planName: "Pro", amountText: "$25" })]),
    );

    const built = buildPricingComparisonRows(db, "lovable", {
      plans: [plan({ planKey: "pro", planName: "Pro", amountText: "$29" })],
      captureId: "cap-new",
      capturedAt: "2026-12-07T08:00:00Z",
      sourceUrl: "https://lovable.dev/pricing",
      requestedUrl: "https://lovable.dev/pricing",
    });

    expect(built[0]?.previousPriceText).toBeTruthy();
    expect(built[0]?.changeDirection).toBe("increase");
    expect(built[0]?.previousCaptureId).toBe("cap-old");
  });

  it("shows em dash when no historical observation exists", () => {
    const db = getDb();
    const built = buildPricingComparisonRows(db, "bolt", {
      plans: [plan({ planKey: "pro", planName: "Pro", amountText: "$19" })],
      captureId: "cap1",
      capturedAt: "2026-12-07T08:00:00Z",
      sourceUrl: "https://bolt.new/pricing",
      requestedUrl: "https://bolt.new/pricing",
    });
    expect(built[0]?.changeLabel).toBe("—");
    expect(built[0]?.previousPriceText).toBeNull();
  });
});