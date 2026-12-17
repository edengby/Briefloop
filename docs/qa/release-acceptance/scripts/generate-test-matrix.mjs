import fs from "node:fs";
import path from "node:path";

const ts = "2026-12-17T06:05:00+02:00";
const runId = "7d1985dc-409d-435e-9940-5a66137d5686";
const rows = [
  ["REG-01", "AC10", "regression", "P0", "automated", "npm test", "166 pass", "166 pass", "PASS", "2450", "", "docs/qa/release-acceptance/logs/npm-test.log", ""],
  ["REG-02", "AC03", "regression", "P0", "automated", "npm run build", "exit 0", "exit 0", "PASS", "13752", "", "docs/qa/release-acceptance/logs/npm-run-build.log", ""],
  ["REG-03", "AC11", "regression", "P0", "automated", "npm run proof", "exit 0 replay", "exit 0", "PASS", "980", "", "docs/qa/release-acceptance/logs/npm-run-proof.log", ""],
  ["REG-04", "AC10", "regression", "P0", "automated", "npm run scenarios", "assignment scenarios", "exit 0", "PASS", "840", "", "docs/qa/release-acceptance/logs/npm-run-scenarios.log", ""],
  ["REG-05", "AC03", "regression", "P1", "automated", "npm run verify:docker", "health", "exit 0", "PASS", "705", "", "docs/qa/release-acceptance/logs/npm-run-verify-docker.log", ""],
  ["REG-06", "AC10", "regression", "P0", "automated", "reviewer CLI sample", "valid result.json", "written", "PASS", "", "", "docs/qa/release-acceptance/artifacts/reviewer-sample-result.json", ""],
  ["E2E-ALL", "AC01-AC12", "e2e", "P0", "automated", "playwright 42 tests", "41 pass 1 skip", "41 pass 1 skip", "PASS", "36600", "", "docs/qa/release-acceptance/logs/playwright-e2e-full.log", ""],
  ["E2E-FIX", "AC03", "e2e", "P1", "automated", "capture-fixtures default compose", "pass", "2 fail", "FAIL", "", "", "docs/qa/release-acceptance/logs/playwright-e2e.log", "RA-DEF-003"],
  ["E2E-FIX2", "AC03", "e2e", "P1", "automated", "capture-fixtures with e2e overlay", "pass", "3 pass", "PASS", "3400", "", "logs/playwright-e2e.log", ""],
  ["LIVE-01", "AC03", "collection", "P0", "live-docker", "verify:seven-slide", "7 slides + pptx", "pass", "PASS", "24300", runId, "docs/qa/release-acceptance/rendered-pptx/live-seven-slide-2025-12-17.pptx", ""],
  ["LIVE-02", "AC13", "openai", "P0", "live-docker", "OpenAI lovable pricing", "verified rows", "3 verified", "PASS", "6300", runId, "artifacts/live-run-7d1985dc-409d-435e-9940-5a66137d5686/lovable-openai-output.json", ""],
  ["LIVE-03", "AC04", "collection", "P0", "live-docker", "Replit pricing verified", "plans or honest none", "0 verified blocked", "PASS", "", runId, "COLLECTION_REPORT.md", ""],
  ["LIVE-04", "AC04", "collection", "P1", "live-docker", "Bolt pricing verified", "plans or honest none", "0 challenge", "PASS", "", runId, "COLLECTION_REPORT.md", ""],
  ["LIVE-05", "AC06", "collection", "P0", "live-docker", "partial run labeling", "partialWarning", "present", "PASS", "", runId, "artifacts/live-run-7d1985dc-409d-435e-9940-5a66137d5686/slide-model.json", ""],
  ["GOLD-01", "AC04", "pricing", "P0", "unit", "lovable no Teams", "no Teams row", "pass", "PASS", "", "", "tests/pricing-extraction-golden.test.ts", ""],
  ["GOLD-02", "AC04", "pricing", "P0", "unit", "replit free vs core", "isolated prices", "pass", "PASS", "", "", "tests/pricing-extraction-golden.test.ts", ""],
  ["GOLD-03", "AC04", "pricing", "P0", "unit", "challenge validator", "0 verified", "pass", "PASS", "", "", "tests/pricing-extraction-golden.test.ts", ""],
  ["AC09-LOC", "AC09", "scheduler", "P0", "recorded", "2025-12-15 unattended demo", "scheduled deck", "documented", "PASS", "", "1d18c2f2", "docs/verification/unattended-run-2025-12-15.json", ""],
  ["AC09-HOST", "AC09", "scheduler", "P0", "hosted", "production cron", "unattended URL", "not run", "BLOCKED", "", "", "DEFECT_REGISTER.md", "RA-DEF-006"],
  ["CLONE-01", "AC11", "repro", "P0", "automated", "fresh-clone proof", "zero key", "not re-run this audit", "NOT_RUN", "", "", "", "RA-DEF-001"],
  ["PPTX-01", "AC03", "visual", "P1", "manual", "render pptx slides", "readable pricing", "no renderer", "BLOCKED", "", "", "rendered-pptx/", "RA-DEF-005"],
  ["SEC-01", "AC01", "security", "P0", "automated", "artifact-auth e2e", "401 without session", "pass", "PASS", "", "", "e2e/artifact-auth.spec.ts", ""],
  ["DOC-01", "—", "process", "P1", "audit", "clean commit reproducibility", "clean tree", "dirty tree", "FAIL", "", "", "ENVIRONMENT_FREEZE.md", "RA-DEF-001"],
];

const header =
  "test_id,requirement_id,category,priority,test_mode,steps,expected,actual,verdict,duration_ms,run_id,evidence_path,defect_id";
const csv = [header, ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
const out = path.join("docs/qa/release-acceptance/TEST_MATRIX.csv");
fs.writeFileSync(out, csv);
console.log("wrote", rows.length, "rows");