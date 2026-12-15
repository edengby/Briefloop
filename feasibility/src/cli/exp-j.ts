import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { runExperimentJ } from "../experiments/exp-j.js";
import { PATHS, ensureDir } from "../paths.js";

const result = runExperimentJ();
ensureDir(PATHS.results);
writeFileSync(join(PATHS.results, "experiment-j.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));