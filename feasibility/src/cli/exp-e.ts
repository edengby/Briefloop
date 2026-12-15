import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runExperimentE } from "../experiments/exp-e.js";
import { PATHS, ensureDir } from "../paths.js";

const runId = process.argv[2] ?? JSON.parse(readFileSync(join(PATHS.results, "experiment-a.json"), "utf-8")).runId;
const result = runExperimentE(runId);
ensureDir(PATHS.results);
writeFileSync(join(PATHS.results, "experiment-e.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));