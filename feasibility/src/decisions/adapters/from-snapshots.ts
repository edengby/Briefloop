import type { Signal } from "../../schemas/decision.js";
import type { SnapshotBundle } from "../../snapshots/store.js";
import { emptyContext, type DecisionContext } from "../engine.js";

export function snapshotsToSignals(snapshots: SnapshotBundle[]): Signal[] {
  return snapshots.map((s) => ({
    id: `signal-pricing-${s.competitorId}-${s.runId}`,
    type: "pricing" as const,
    competitorId: s.competitorId,
    payload: { runId: s.runId },
  }));
}

export function contextFromSnapshots(snapshots: SnapshotBundle[]): DecisionContext {
  const ctx = emptyContext();
  for (const s of snapshots) {
    const sigId = `signal-pricing-${s.competitorId}-${s.runId}`;
    ctx.pricingBySignalId.set(sigId, s.pricing);
    ctx.sourceUrlsBySignalId.set(sigId, [s.pricingUrl]);
    ctx.snapshotIdsBySignalId.set(sigId, s.pricing.map((p) => p.evidence.snapshotId));
  }
  return ctx;
}