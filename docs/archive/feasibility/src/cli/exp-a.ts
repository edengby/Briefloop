import { runExperimentA, writeExperimentAResult } from "../collect/accessibility-probe.js";

const result = await runExperimentA();
writeExperimentAResult(result);
console.log(JSON.stringify({ status: result.status, runId: result.runId, pages: result.observations.length }, null, 2));