import { describe, expect, it } from "vitest";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import {
  promotionFingerprint,
  upsertPromotionEvent,
  markPromotionsNoLongerObserved,
} from "@/src/monitoring/market-events";
import type { ValidatedPromotion } from "@/src/pricing-extraction/validate-promotions";

function seedDb(): Database.Database {
  const db = new Database(":memory:");
  const dir = path.join(process.cwd(), "src/storage/migrations");
  for (const file of [
    "001_initial.sql",
    "002_m2_slice.sql",
    "003_competitors_m3.sql",
    "004_release.sql",
    "005_capture_verification.sql",
    "006_continuous_monitoring.sql",
  ]) {
    db.exec(fs.readFileSync(path.join(dir, file), "utf8"));
  }
  db.prepare(
    `INSERT OR IGNORE INTO competitors (id, name, homepage_url, pricing_url) VALUES ('bolt','Bolt','https://bolt.new/','https://bolt.new/pricing')`,
  ).run();
  return db;
}

const promo: ValidatedPromotion = {
  planName: "Pro",
  promotionTitle: "Holiday 20% off",
  promotionType: "temporary_discount",
  originalPrice: 25,
  promotionalPrice: 20,
  currency: "USD",
  discountPercent: 20,
  billingInterval: "monthly",
  billingBasis: "flat",
  eligibilityRestrictions: "New customers only",
  promotionalCode: null,
  explicitStartDate: null,
  explicitExpirationDate: "2026-12-20",
  supportingSourceText: "Holiday 20% off Pro plan for new customers",
  evidenceBlockId: "evidence-block-1",
  verified: true,
};

describe("market-events lifecycle", () => {
  it("does not duplicate the same promotion fingerprint", () => {
    const db = seedDb();
    const fp = promotionFingerprint("bolt", promo);
    const id1 = upsertPromotionEvent(db, {
      competitorId: "bolt",
      promo,
      observedAt: "2026-12-17T07:00:00.000Z",
      sourceUrl: "https://bolt.new/pricing",
      captureId: "cap-1",
      snapshotId: "snap-1",
    });
    const id2 = upsertPromotionEvent(db, {
      competitorId: "bolt",
      promo,
      observedAt: "2026-12-17T19:00:00.000Z",
      sourceUrl: "https://bolt.new/pricing",
      captureId: "cap-2",
      snapshotId: "snap-2",
    });
    expect(id1).toBe(id2);
    const count = db.prepare(`SELECT COUNT(*) AS c FROM market_events WHERE fingerprint = ?`).get(fp) as {
      c: number;
    };
    expect(count.c).toBe(1);
  });

  it("marks promotion no longer observed when absent", () => {
    const db = seedDb();
    upsertPromotionEvent(db, {
      competitorId: "bolt",
      promo,
      observedAt: "2026-12-17T07:00:00.000Z",
      sourceUrl: "https://bolt.new/pricing",
      captureId: "cap-1",
      snapshotId: "snap-1",
    });
    markPromotionsNoLongerObserved(db, "bolt", new Set(), "2026-12-17T19:00:00.000Z");
    const row = db
      .prepare(`SELECT status FROM market_events WHERE competitor_id = 'bolt'`)
      .get() as { status: string };
    expect(row.status).toBe("no_longer_observed");
  });
});