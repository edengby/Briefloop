import { NextResponse } from "next/server";
import { isAuthenticated } from "@/src/lib/auth";
import { getDb } from "@/src/storage/db";
import type { MarketEventRecord } from "@/src/monitoring/market-event-types";

export async function GET(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const competitorId = url.searchParams.get("competitor");
  const category = url.searchParams.get("category");
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");

  const db = getDb();
  let query = `SELECT
    id,
    competitor_id AS competitorId,
    event_type AS eventType,
    plan_name AS planName,
    promotion_title AS promotionTitle,
    description,
    original_price_text AS originalPriceText,
    current_price_text AS currentPriceText,
    currency,
    discount_percent AS discountPercent,
    billing_interval AS billingInterval,
    billing_basis AS billingBasis,
    eligibility_restrictions AS eligibilityRestrictions,
    promotional_code AS promotionalCode,
    explicit_start_date AS explicitStartDate,
    explicit_expiration_date AS explicitExpirationDate,
    status,
    fingerprint,
    first_observed_at AS firstObservedAt,
    last_verified_at AS lastVerifiedAt,
    source_url AS sourceUrl,
    latest_capture_id AS latestCaptureId,
    latest_snapshot_id AS latestSnapshotId
   FROM market_events WHERE 1=1`;
  const params: unknown[] = [];

  if (competitorId) {
    query += ` AND competitor_id = ?`;
    params.push(competitorId);
  }
  if (from) {
    query += ` AND first_observed_at >= ?`;
    params.push(from);
  }
  if (to) {
    query += ` AND first_observed_at <= ?`;
    params.push(to);
  }
  if (category === "price") {
    query += ` AND event_type IN ('price_increase','price_decrease','plan_added','plan_removed')`;
  } else if (category === "promotions") {
    query += ` AND event_type NOT IN ('price_increase','price_decrease','plan_added','plan_removed')`;
  }
  query += ` ORDER BY first_observed_at DESC LIMIT 200`;

  const events = db.prepare(query).all(...params) as MarketEventRecord[];
  const competitors = db
    .prepare(`SELECT id, name FROM competitors WHERE active = 1`)
    .all() as { id: string; name: string }[];
  const names = Object.fromEntries(competitors.map((c) => [c.id, c.name]));

  return NextResponse.json({
    events: events.map((e) => ({ ...e, competitorName: names[e.competitorId] ?? e.competitorId })),
  });
}