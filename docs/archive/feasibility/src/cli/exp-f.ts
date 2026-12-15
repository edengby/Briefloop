import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { getPrimaryCompetitors } from "../../competitors.config.js";
import { generateMondayBriefPptx } from "../present/pptx.js";
import { PATHS, ensureDir } from "../paths.js";
import { loadLatestSnapshot } from "../snapshots/store.js";
import { isoNow } from "../util/ids.js";

const snapshots = getPrimaryCompetitors()
  .map((c) => loadLatestSnapshot(c.id))
  .filter((s): s is NonNullable<typeof s> => !!s);

if (snapshots.length === 0) {
  const { runLiveCollection } = await import("../collect/live-collection.js");
  const live = await runLiveCollection();
  for (const c of getPrimaryCompetitors()) {
    const s = loadLatestSnapshot(c.id);
    if (s) snapshots.push(s);
  }
  void live;
}

const path = await generateMondayBriefPptx(snapshots);
const result = {
  experiment: "F",
  startedAt: isoNow(),
  path,
  slideCount: snapshots.length + 1,
  googleSlidesNote:
    "Google Slides API requires OAuth service account or user consent; not implemented in feasibility. PPTX uploads to Slides manually.",
  status: snapshots.length >= 3 ? "PASS" : "PARTIAL",
};
ensureDir(PATHS.results);
writeFileSync(join(PATHS.results, "experiment-f.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));