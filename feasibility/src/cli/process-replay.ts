import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { runReplayCollection } from "../collect/live-collection.js";
import { PATHS, ensureDir } from "../paths.js";

const runArg = process.argv.find((a) => a.startsWith("--run="));
const runId = runArg?.split("=")[1] ?? process.argv[2];
if (!runId) {
  console.error("Usage: npm run process:replay -- --run=<runId>");
  process.exit(1);
}
const result = await runReplayCollection(runId);
ensureDir(PATHS.replay);
writeFileSync(
  join(PATHS.results, `replay-output-${runId}.json`),
  JSON.stringify({ label: "REPLAYED_RESULT", ...result }, null, 2),
);
console.log(JSON.stringify(result, null, 2));