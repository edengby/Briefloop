import type { AssignmentOutput, Signal } from "../schemas/decision.js";
import { AssignmentOutputSchema } from "../schemas/decision.js";
import type { PricingPlanRow } from "../schemas/pricing.js";
import { isoNow } from "../util/ids.js";

export interface DecisionContext {
  pricingBySignalId: Map<string, PricingPlanRow[]>;
  sourceUrlsBySignalId: Map<string, string[]>;
  snapshotIdsBySignalId: Map<string, string[]>;
  costUsd: number | null;
  startedAt: string;
  errors: string[];
}

export function runDecisionEngine(signals: Signal[], ctx: DecisionContext): AssignmentOutput {
  const items: AssignmentOutput["items"] = [];
  const skipped: AssignmentOutput["skipped"] = [];
  const accounted = new Set<string>();

  const sorted = [...signals].sort((a, b) => a.id.localeCompare(b.id));
  const seenIds = new Set<string>();

  for (const sig of sorted) {
    if (seenIds.has(sig.id)) {
      ctx.errors.push(`Duplicate signal id: ${sig.id}`);
      skipped.push({ id: sig.id, reason: "Duplicate signal id — skipped duplicate" });
      accounted.add(sig.id);
      continue;
    }
    seenIds.add(sig.id);

    if (sig.type === "ad" || sig.type === "launch") {
      skipped.push({
        id: sig.id,
        reason: `MVP scope: ${sig.type} signals not evaluated in Monday Brief feasibility (pricing-only focus)`,
      });
      accounted.add(sig.id);
      continue;
    }

    if (sig.type === "pricing") {
      const plans = ctx.pricingBySignalId.get(sig.id) ?? [];
      const urls = ctx.sourceUrlsBySignalId.get(sig.id) ?? [];
      const snaps = ctx.snapshotIdsBySignalId.get(sig.id) ?? [];

      const numericPlans = plans.filter((p) => p.price.kind === "known");
      if (plans.length === 0) {
        skipped.push({
          id: sig.id,
          reason: "No pricing observation available for signal",
        });
        accounted.add(sig.id);
        continue;
      }

      const unverified = plans.filter(
        (p) => p.price.kind === "known" && !p.evidence?.exactText,
      );
      if (unverified.length > 0) {
        skipped.push({
          id: sig.id,
          reason: "Numerical pricing claim without evidence text (no link, no number policy)",
        });
        accounted.add(sig.id);
        continue;
      }

      const actions: string[] = [];
      for (const plan of numericPlans) {
        if (plan.price.kind !== "known") continue;
        actions.push(
          `Verify ${plan.planName} at ${plan.sourceUrl} — ${plan.price.rawText} (${plan.price.interval})`,
        );
      }
      if (numericPlans.length === 0) {
        actions.push(
          `Review non-numeric pricing (contact sales / usage) for ${sig.competitorId ?? "competitor"} at ${urls[0] ?? "source URL"}`,
        );
      }

      const confidence = numericPlans.length > 0 ? 0.85 : 0.55;
      items.push({
        id: `item-${sig.id}`,
        source_ids: [sig.id],
        confidence,
        action: actions.join("; ") || "Review pricing page manually",
        why: `Evidence-backed pricing signal with ${numericPlans.length} numeric plan(s) and source link(s).`,
        source_urls: urls.length ? urls : undefined,
        evidence_snapshot_ids: snaps.length ? snaps : undefined,
      });
      accounted.add(sig.id);
    }
  }

  for (const sig of sorted) {
    if (!accounted.has(sig.id)) {
      skipped.push({ id: sig.id, reason: "Unhandled signal type or state" });
      accounted.add(sig.id);
    }
  }

  const output: AssignmentOutput = {
    built_for: "maya",
    items,
    skipped,
    run: {
      started_at: ctx.startedAt,
      cost_usd: ctx.costUsd,
      errors: ctx.errors,
    },
  };

  validateAccounting(signals, output);
  return AssignmentOutputSchema.parse(output);
}

function validateAccounting(signals: Signal[], output: AssignmentOutput): void {
  const ids = signals.map((s) => s.id);
  const covered = new Set<string>();
  for (const item of output.items) {
    for (const sid of item.source_ids) {
      if (covered.has(sid)) throw new Error(`Signal ${sid} accounted more than once`);
      covered.add(sid);
    }
  }
  for (const s of output.skipped) {
    if (covered.has(s.id)) throw new Error(`Signal ${s.id} accounted more than once`);
    covered.add(s.id);
  }
  for (const id of ids) {
    if (!covered.has(id)) throw new Error(`Signal ${id} not accounted for`);
  }
}

export function emptyContext(startedAt?: string): DecisionContext {
  return {
    pricingBySignalId: new Map(),
    sourceUrlsBySignalId: new Map(),
    snapshotIdsBySignalId: new Map(),
    costUsd: null,
    startedAt: startedAt ?? isoNow(),
    errors: [],
  };
}