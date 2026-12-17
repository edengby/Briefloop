import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validatePromotionCandidates } from "@/src/pricing-extraction/validate-promotions";
import type { PromotionRow } from "@/src/pricing-extraction/validate-promotions";
import { upsertPromotionEvent } from "@/src/monitoring/market-events";
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";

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
  return db;
}

const auditRoot =
  "docs/qa/final-submission-audit/artifacts/live-run-07d84f84";

function loadArchive(competitor: "lovable" | "bolt") {
  const base = path.join(process.cwd(), auditRoot, competitor);
  const html = fs.readFileSync(path.join(base, "pricing.html"), "utf8");
  const openai = JSON.parse(
    fs.readFileSync(path.join(base, "extraction", competitor, "openai-output.json"), "utf8"),
  ) as { promotions: PromotionRow[] };
  return { html, promotions: openai.promotions };
}

describe("archived OpenAI promotion candidates (P0-002)", () => {
  it("Lovable: annual and student promos verify without invented expiration", () => {
    const { html, promotions } = loadArchive("lovable");
    const { verified, rejected } = validatePromotionCandidates({ html, promotions });
    expect(rejected).toHaveLength(0);
    expect(verified).toHaveLength(2);
    const annual = verified.find((p) => /2 months free/i.test(p.promotionTitle ?? ""));
    expect(annual?.promotionType).toBe("annual_subscription_discount");
    expect(annual?.explicitExpirationDate).toBeNull();
    expect(annual?.supportingSourceText).toMatch(/2 months free/i);
    const student = verified.find((p) => /student/i.test(p.promotionTitle ?? ""));
    expect(student?.eligibilityRestrictions).toMatch(/up to 50%/i);
    expect(student?.explicitExpirationDate).toBeNull();
  });

  it("Bolt: yearly savings promo preserves up to language", () => {
    const { html, promotions } = loadArchive("bolt");
    const { verified, rejected } = validatePromotionCandidates({ html, promotions });
    expect(rejected).toHaveLength(0);
    expect(verified.length).toBeGreaterThanOrEqual(1);
    const yearly = verified.find((p) => /28%/.test(p.promotionTitle ?? ""));
    expect(yearly?.supportingSourceText).toMatch(/up to 28%/i);
    expect(yearly?.promotionType).toBe("annual_subscription_discount");
  });

  it("verified promotions persist as market events", () => {
    const db = seedDb();
    const competitorId = `promo-test-${randomUUID().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO competitors (id, name, homepage_url, pricing_url, active) VALUES (?, ?, ?, ?, 1)`,
    ).run(competitorId, "Promo Test", "https://example.com", "https://example.com/pricing");
    const { html, promotions } = loadArchive("lovable");
    const { verified } = validatePromotionCandidates({ html, promotions });
    const observedAt = new Date().toISOString();
    for (const promo of verified) {
      upsertPromotionEvent(db, {
        competitorId,
        promo,
        observedAt,
        sourceUrl: "https://example.com/pricing",
        captureId: randomUUID(),
        snapshotId: randomUUID(),
      });
    }
    const rows = db
      .prepare(`SELECT promotion_title FROM market_events WHERE competitor_id = ?`)
      .all(competitorId) as { promotion_title: string }[];
    expect(rows.length).toBe(2);
    db.prepare(`DELETE FROM market_events WHERE competitor_id = ?`).run(competitorId);
    db.prepare(`DELETE FROM competitors WHERE id = ?`).run(competitorId);
  });
});