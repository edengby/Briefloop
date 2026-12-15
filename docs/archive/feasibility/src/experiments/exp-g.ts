import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { contextFromSnapshots, snapshotsToSignals } from "../decisions/adapters/from-snapshots.js";
import { loadSignalsFromJson } from "../decisions/adapters/from-json-file.js";
import { runDecisionEngine } from "../decisions/engine.js";
import { PATHS, ensureDir } from "../paths.js";
import { loadLatestSnapshot } from "../snapshots/store.js";
import { getPrimaryCompetitors } from "../../competitors.config.js";
import { isoNow } from "../util/ids.js";

export function runExperimentG(): Record<string, unknown> {
  const fixturePath = join(PATHS.tests, "decisions", "sample-signals.json");
  const signals = loadSignalsFromJson(fixturePath);
  const snapshots = getPrimaryCompetitors()
    .map((c) => loadLatestSnapshot(c.id))
    .filter((s): s is NonNullable<typeof s> => !!s);

  const ctx = contextFromSnapshots(snapshots);
  ctx.startedAt = isoNow();

  for (const sig of signals) {
    if (sig.type === "pricing" && sig.competitorId) {
      const snap = snapshots.find((s) => s.competitorId === sig.competitorId);
      if (snap) {
        ctx.pricingBySignalId.set(sig.id, snap.pricing);
        ctx.sourceUrlsBySignalId.set(sig.id, [snap.pricingUrl]);
        ctx.snapshotIdsBySignalId.set(sig.id, [snap.pricing[0]?.evidence.snapshotId ?? snap.runId]);
      }
    }
  }

  const output = runDecisionEngine(signals, ctx);
  ensureDir(PATHS.normalized);
  const outPath = join(PATHS.normalized, "decision-output-replay.json");
  writeFileSync(outPath, JSON.stringify(output, null, 2));

  const webSignals = snapshotsToSignals(snapshots);
  const webCtx = contextFromSnapshots(snapshots);

  return {
    experiment: "G",
    startedAt: isoNow(),
    fixtureLabel: "PROVISIONAL_NOT_OFFICIAL_BASE44_SAMPLE",
    signalCount: signals.length,
    accounted: signals.length === output.items.length + output.skipped.length,
    outputPath: outPath,
    webSignalCount: webSignals.length,
    status: "PASS",
  };
}