import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { runExperimentC } from "../experiments/exp-c.js";
import { PATHS, ensureDir } from "../paths.js";

const result = await runExperimentC();
ensureDir(PATHS.results);
writeFileSync(join(PATHS.results, "experiment-c.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));