import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { runExperimentG } from "../experiments/exp-g.js";
import { PATHS, ensureDir } from "../paths.js";

const result = runExperimentG();
ensureDir(PATHS.results);
writeFileSync(join(PATHS.results, "experiment-g.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));