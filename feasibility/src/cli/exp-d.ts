import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runExperimentD } from "../experiments/exp-d.js";
import { PATHS, ensureDir } from "../paths.js";

const runId = process.argv[2] ?? JSON.parse(readFileSync(join(PATHS.results, "experiment-a.json"), "utf-8")).runId;
const result = runExperimentD(runId);
ensureDir(PATHS.results);
writeFileSync(join(PATHS.results, "experiment-d.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));