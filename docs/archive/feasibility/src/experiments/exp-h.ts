import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { runLiveCollection, runReplayCollection } from "../collect/live-collection.js";
import { PATHS, ensureDir } from "../paths.js";
import { isoNow } from "../util/ids.js";

export async function runExperimentH(options?: {
  skipLive?: boolean;
  existingRunId?: string;
}): Promise<Record<string, unknown>> {
  let liveRunId = options?.existingRunId;
  let replayOk = false;
  let error: string | undefined;

  if (!options?.skipLive && !liveRunId) {
    const live = await runLiveCollection();
    liveRunId = live.runId;
  }

  if (!liveRunId) {
    return {
      experiment: "H",
      startedAt: isoNow(),
      status: "NOT TESTED",
      reason: "No live run available for replay",
    };
  }

  try {
    const replay = await runReplayCollection(liveRunId);
    ensureDir(PATHS.results);
    const out = {
      label: "REPLAYED_RESULT",
      liveRunId,
      replayRunId: replay.runId,
      snapshotCount: replay.snapshots.length,
      recomputed: true,
      usedApiKeys: false,
    };
    writeFileSync(join(PATHS.results, "experiment-h-replay.json"), JSON.stringify(out, null, 2));
    writeFileSync(join(PATHS.replay, "latest-replay-demo.json"), JSON.stringify(out, null, 2));
    replayOk = true;
  } catch (e) {
    error = String(e);
  }

  return {
    experiment: "H",
    startedAt: isoNow(),
    liveRunId,
    replayOk,
    error,
    artifact: join(PATHS.results, "experiment-h-replay.json"),
    status: replayOk ? "PASS" : "FAIL",
  };
}