import { createHash, randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import type { PricingPlanRow } from "@/src/core/pricing";
import { comparePricingEvidence } from "@/src/core/pricing-intelligence";
import type { ValidatedPromotion } from "@/src/pricing-extraction/validate-promotions";
import type { MarketEventRecord, MarketEventStatus, MarketEventType } from "@/src/monitoring/market-event-types";

export function promotionFingerprint(
  competitorId: string,
  promo: ValidatedPromotion,
): string {
  const payload = [
    competitorId,
    promo.promotionType ?? "",
    (promo.promotionTitle ?? "").toLowerCase().trim(),
    (promo.planName ?? "").toLowerCase().trim(),
    promo.promotionalPrice?.toString() ?? "",
    promo.originalPrice?.toString() ?? "",
    (promo.promotionalCode ?? "").toLowerCase(),
  ].join("|");
  return createHash("sha256").update(payload).digest("hex").slice(0, 32);
}

function priceChangeFingerprint(
  competitorId: string,
  planKey: string,
  kind: string,
): string {
  return createHash("sha256").update(`${competitorId}|${planKey}|${kind}`).digest("hex").slice(0, 32);
}

function mapPromotionType(t: string | null): MarketEventType {
  const m: Record<string, MarketEventType> = {
    temporary_discount: "temporary_discount",
    limited_time_promotion: "limited_time_promotion",
    introductory_pricing: "introductory_pricing",
    free_trial_extension: "free_trial_extension",
    bonus_credits: "bonus_credits",
    annual_subscription_discount: "annual_subscription_discount",
    promotional_coupon: "promotional_coupon",
    billing_condition_change: "billing_condition_change",
    other: "other",
  };
  return m[t ?? ""] ?? "other";
}

export function upsertPromotionEvent(
  db: Database.Database,
  opts: {
    competitorId: string;
    promo: ValidatedPromotion;
    observedAt: string;
    sourceUrl: string;
    captureId: string;
    snapshotId: string;
  },
): string {
  const fingerprint = promotionFingerprint(opts.competitorId, opts.promo);
  const eventType = mapPromotionType(opts.promo.promotionType);
  const existing = db
    .prepare(`SELECT id, history_json FROM market_events WHERE competitor_id = ? AND fingerprint = ?`)
    .get(opts.competitorId, fingerprint) as { id: string; history_json: string } | undefined;

  let status: MarketEventStatus = "active";
  if (opts.promo.explicitExpirationDate) {
    const exp = Date.parse(opts.promo.explicitExpirationDate);
    if (!Number.isNaN(exp) && exp < Date.parse(opts.observedAt)) {
      status = "expired";
    }
  }

  const description =
    opts.promo.promotionTitle ??
    `${eventType}${opts.promo.planName ? ` — ${opts.promo.planName}` : ""}`;

  if (existing) {
    const history = JSON.parse(existing.history_json) as unknown[];
    history.push({ at: opts.observedAt, note: "reobserved", snapshotId: opts.snapshotId });
    db.prepare(
      `UPDATE market_events SET
        last_verified_at = ?, status = ?, latest_capture_id = ?, latest_snapshot_id = ?,
        current_price_text = ?, discount_percent = ?, eligibility_restrictions = ?,
        explicit_expiration_date = COALESCE(?, explicit_expiration_date),
        history_json = ?
       WHERE id = ?`,
    ).run(
      opts.observedAt,
      status === "expired" ? "expired" : "active",
      opts.captureId,
      opts.snapshotId,
      opts.promo.promotionalPrice != null
        ? `${opts.promo.currency ?? ""} ${opts.promo.promotionalPrice}`
        : opts.promo.discountPercent != null
          ? `${opts.promo.discountPercent}% off`
          : null,
      opts.promo.discountPercent,
      opts.promo.eligibilityRestrictions,
      opts.promo.explicitExpirationDate,
      JSON.stringify(history),
      existing.id,
    );
    return existing.id;
  }

  const id = randomUUID();
  db.prepare(
    `INSERT INTO market_events (
      id, competitor_id, event_type, plan_name, promotion_title, description,
      original_price_text, current_price_text, currency, discount_percent,
      billing_interval, billing_basis, eligibility_restrictions, promotional_code,
      explicit_start_date, explicit_expiration_date, status, fingerprint,
      first_observed_at, last_verified_at, source_url, latest_capture_id, latest_snapshot_id, history_json
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).run(
    id,
    opts.competitorId,
    eventType,
    opts.promo.planName,
    opts.promo.promotionTitle,
    description,
    opts.promo.originalPrice != null
      ? `${opts.promo.currency ?? ""} ${opts.promo.originalPrice}`
      : null,
    opts.promo.promotionalPrice != null
      ? `${opts.promo.currency ?? ""} ${opts.promo.promotionalPrice}`
      : null,
    opts.promo.currency,
    opts.promo.discountPercent,
    opts.promo.billingInterval,
    opts.promo.billingBasis,
    opts.promo.eligibilityRestrictions,
    opts.promo.promotionalCode,
    opts.promo.explicitStartDate,
    opts.promo.explicitExpirationDate,
    status,
    fingerprint,
    opts.observedAt,
    opts.observedAt,
    opts.sourceUrl,
    opts.captureId,
    opts.snapshotId,
    JSON.stringify([{ at: opts.observedAt, note: "created" }]),
  );
  return id;
}

export function recordPriceStructureChanges(
  db: Database.Database,
  opts: {
    competitorId: string;
    previousPlans: PricingPlanRow[];
    currentPlans: PricingPlanRow[];
    observedAt: string;
    sourceUrl: string;
    captureId: string;
    snapshotId: string;
  },
): void {
  const cmp = comparePricingEvidence(opts.previousPlans, opts.currentPlans);
  for (const change of cmp.changes) {
    let eventType: MarketEventType = "other";
    let fingerprint = "";
    let planName = "";
    let description = "";
    let originalText: string | null = null;
    let currentText: string | null = null;

    if (change.kind === "price_change") {
      eventType = change.direction === "increase" ? "price_increase" : "price_decrease";
      planName = change.planName;
      fingerprint = priceChangeFingerprint(opts.competitorId, change.planKey, eventType);
      originalText = `${change.previous.currency} ${change.previous.amount}/${change.previous.interval}`;
      currentText = `${change.current.currency} ${change.current.amount}/${change.current.interval}`;
      description = `${planName}: ${originalText} → ${currentText}`;
    } else if (change.kind === "plan_added") {
      eventType = "plan_added";
      planName = change.planName;
      fingerprint = priceChangeFingerprint(opts.competitorId, change.planKey, "plan_added");
      description = `New plan: ${planName}`;
    } else if (change.kind === "plan_removed") {
      eventType = "plan_removed";
      planName = change.planName;
      fingerprint = priceChangeFingerprint(opts.competitorId, change.planKey, "plan_removed");
      description = `Plan removed: ${planName}`;
    } else {
      continue;
    }

    const existing = db
      .prepare(`SELECT id FROM market_events WHERE competitor_id = ? AND fingerprint = ?`)
      .get(opts.competitorId, fingerprint) as { id: string } | undefined;

    if (existing) {
      db.prepare(
        `UPDATE market_events SET last_verified_at = ?, latest_capture_id = ?, latest_snapshot_id = ?,
          current_price_text = ?, original_price_text = ?, status = 'active' WHERE id = ?`,
      ).run(
        opts.observedAt,
        opts.captureId,
        opts.snapshotId,
        currentText,
        originalText,
        existing.id,
      );
      continue;
    }

    const id = randomUUID();
    db.prepare(
      `INSERT INTO market_events (
        id, competitor_id, event_type, plan_name, promotion_title, description,
        original_price_text, current_price_text, status, fingerprint,
        first_observed_at, last_verified_at, source_url, latest_capture_id, latest_snapshot_id, history_json
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      opts.competitorId,
      eventType,
      planName,
      null,
      description,
      originalText,
      currentText,
      "active",
      fingerprint,
      opts.observedAt,
      opts.observedAt,
      opts.sourceUrl,
      opts.captureId,
      opts.snapshotId,
      JSON.stringify([{ at: opts.observedAt, note: "price_structure_change" }]),
    );
  }
}

export function markPromotionsNoLongerObserved(
  db: Database.Database,
  competitorId: string,
  activeFingerprints: Set<string>,
  observedAt: string,
): void {
  const rows = db
    .prepare(
      `SELECT id, fingerprint FROM market_events
       WHERE competitor_id = ? AND status = 'active'
         AND event_type IN (
           'temporary_discount','limited_time_promotion','introductory_pricing',
           'free_trial_extension','bonus_credits','annual_subscription_discount',
           'promotional_coupon','billing_condition_change','other'
         )`,
    )
    .all(competitorId) as { id: string; fingerprint: string }[];

  for (const row of rows) {
    if (!activeFingerprints.has(row.fingerprint)) {
      db.prepare(
        `UPDATE market_events SET status = 'no_longer_observed', last_verified_at = ? WHERE id = ?`,
      ).run(observedAt, row.id);
    }
  }
}

export function listMarketEventsForPresentation(
  db: Database.Database,
  sinceIso: string,
  untilIso: string,
): MarketEventRecord[] {
  return db
    .prepare(
      `SELECT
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
       FROM market_events
       WHERE (
         (first_observed_at >= ? AND first_observed_at <= ?)
         OR (last_verified_at >= ? AND last_verified_at <= ?)
         OR (status IN ('expired','no_longer_observed') AND last_verified_at >= ? AND last_verified_at <= ?)
       )
       ORDER BY first_observed_at DESC`,
    )
    .all(sinceIso, untilIso, sinceIso, untilIso, sinceIso, untilIso) as MarketEventRecord[];
}