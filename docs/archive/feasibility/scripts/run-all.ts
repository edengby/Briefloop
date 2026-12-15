import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { runExperimentA, writeExperimentAResult } from "../src/collect/accessibility-probe.js";
import { runExperimentB, writeExperimentBResult } from "../src/collect/screenshot.js";
import { runLiveCollection } from "../src/collect/live-collection.js";
import { runExperimentC } from "../src/experiments/exp-c.js";
import { runExperimentD } from "../src/experiments/exp-d.js";
import { runExperimentE } from "../src/experiments/exp-e.js";
import { runExperimentG } from "../src/experiments/exp-g.js";
import { runExperimentH } from "../src/experiments/exp-h.js";
import { runExperimentJ } from "../src/experiments/exp-j.js";
import { generateMondayBriefPptx } from "../src/present/pptx.js";
import { PATHS, ensureArtifactDirs, ensureDir } from "../src/paths.js";
import { getPrimaryCompetitors } from "../competitors.config.js";
import { loadLatestSnapshot } from "../src/snapshots/store.js";
import { isoNow } from "../src/util/ids.js";

ensureArtifactDirs();

console.log("=== Experiment A ===");
const a = await runExperimentA();
writeExperimentAResult(a);

console.log("=== Experiment B ===");
const b = await runExperimentB();
writeExperimentBResult(b);

console.log("=== Live collection (snapshots + replay source) ===");
const live = await runLiveCollection();

console.log("=== Experiment C ===");
const c = await runExperimentC(a.runId);

console.log("=== Experiment D ===");
const d = runExperimentD(a.runId);

console.log("=== Experiment E ===");
const e = runExperimentE(a.runId);

console.log("=== Experiment F ===");
const snapshots = getPrimaryCompetitors().map((c) => loadLatestSnapshot(c.id)).filter(Boolean);
const pptxPath = await generateMondayBriefPptx(snapshots as NonNullable<ReturnType<typeof loadLatestSnapshot>>[]);
const f = { experiment: "F", path: pptxPath, status: "PASS" };

console.log("=== Experiment G ===");
const g = runExperimentG();

console.log("=== Experiment H ===");
const h = await runExperimentH({ existingRunId: live.runId, skipLive: true });

console.log("=== Experiment I (vitest) ===");
const { execSync } = await import("node:child_process");
execSync("npm test", { stdio: "inherit", cwd: PATHS.root });

console.log("=== Experiment J ===");
const j = runExperimentJ();

const summary = {
  generatedAt: isoNow(),
  experiments: {
    A: a.status,
    B: b.status,
    C: c.status,
    D: d.status,
    E: e.status,
    F: f.status,
    G: g.status,
    H: h.status,
    I: "PASS",
    J: j.status,
  },
  runIds: { accessibility: a.runId, live: live.runId },
};

ensureDir(PATHS.results);
writeFileSync(join(PATHS.results, "summary.json"), JSON.stringify(summary, null, 2));
for (const [k, v] of Object.entries({ c, d, e, f, g, h, j })) {
  writeFileSync(join(PATHS.results, `experiment-${k}.json`), JSON.stringify(v, null, 2));
}

console.log("=== Feasibility summary ===");
console.log(JSON.stringify(summary, null, 2));

const { renderMarkdownReport } = await import("../src/reporting/render-markdown.js");
await renderMarkdownReport();