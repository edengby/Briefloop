import { runExperimentB, writeExperimentBResult } from "../collect/screenshot.js";

const result = await runExperimentB();
writeExperimentBResult(result);
console.log(JSON.stringify({ status: result.status, artifacts: result.artifacts.length }, null, 2));