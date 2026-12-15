import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { runExperimentH } from "../experiments/exp-h.js";
import { PATHS, ensureDir } from "../paths.js";

const skipLive = process.argv.includes("--skip-live");
const result = await runExperimentH({ skipLive });
ensureDir(PATHS.results);
writeFileSync(join(PATHS.results, "experiment-h.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));