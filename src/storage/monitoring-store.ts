import type Database from "better-sqlite3";
import type { PricingPlanRow } from "@/src/core/pricing";
import type { MonitoringSettings } from "@/src/core/monitoring-settings";

export function loadMonitoringSettings(db: Database.Database): MonitoringSettings {
  const row = db
    .prepare(
      `SELECT timezone,
              monitoring_enabled AS monitoringEnabled,
              monitoring_hour_1 AS monitoringHour1,
              monitoring_minute_1 AS monitoringMinute1,
              monitoring_hour_2 AS monitoringHour2,
              monitoring_minute_2 AS monitoringMinute2,
              last_monitoring_run_at AS lastMonitoringRunAt
       FROM workspace_settings WHERE id = 1`,
    )
    .get() as {
    timezone: string;
    monitoringEnabled: number;
    monitoringHour1: number;
    monitoringMinute1: number;
    monitoringHour2: number;
    monitoringMinute2: number;
    lastMonitoringRunAt: string | null;
  };
  return {
    timezone: row.timezone,
    monitoringEnabled: Boolean(row.monitoringEnabled),
    monitoringHour1: row.monitoringHour1,
    monitoringMinute1: row.monitoringMinute1,
    monitoringHour2: row.monitoringHour2,
    monitoringMinute2: row.monitoringMinute2,
    lastMonitoringRunAt: row.lastMonitoringRunAt,
  };
}

export function latestVerifiedSnapshot(
  db: Database.Database,
  competitorId: string,
): {
  id: string;
  pricingJson: string;
  promotionsJson: string;
  contentHash: string | null;
  collectedAt: string;
} | null {
  const row = db
    .prepare(
      `SELECT id, pricing_json AS pricingJson, promotions_json AS promotionsJson,
              content_hash AS contentHash, collected_at AS collectedAt
       FROM pricing_snapshots
       WHERE competitor_id = ? AND verification_status = 'verified'
       ORDER BY collected_at DESC LIMIT 1`,
    )
    .get(competitorId) as
    | {
        id: string;
        pricingJson: string;
        promotionsJson: string;
        contentHash: string | null;
        collectedAt: string;
      }
    | undefined;
  return row ?? null;
}

export function parseSnapshotPlans(json: string): PricingPlanRow[] {
  try {
    return JSON.parse(json) as PricingPlanRow[];
  } catch {
    return [];
  }
}