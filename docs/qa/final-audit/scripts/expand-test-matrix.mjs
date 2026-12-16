/**
 * Merge audit runner results with full test ID catalog + E2E coverage map.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, "..");
const audit = JSON.parse(fs.readFileSync(path.join(OUT, "AUDIT_RESULTS.json"), "utf8"));
const byId = new Map(audit.results.map((r) => [r.test_id, r]));

const e2eMap = {
  "AUTH-01": { status: "PASS", evidence: "e2e/auth, artifact-auth, api-auth", requirement: "AC01" },
  "AUTH-03": { status: "PASS", evidence: "e2e/auth.spec.ts", requirement: "AC01" },
  "AUTH-10": { status: "PASS", evidence: "e2e/auth logout", requirement: "AC01" },
  "GEN-01": { status: "PASS", evidence: "e2e/generation.spec.ts", requirement: "AC02" },
  "GEN-11": { status: "PASS", evidence: "e2e/generation reload", requirement: "AC02" },
  "GEN-12": { status: "PASS", evidence: "e2e/session-persist.spec.ts", requirement: "AC02" },
  "VIEW-02": { status: "PASS", evidence: "e2e/viewer.spec.ts (7 thumbnails)", requirement: "AC03" },
  "VIEW-08": { status: "PASS", evidence: "e2e/workspace-nav keyboard", requirement: "AC12" },
  "EVID-12": { status: "PASS", evidence: "e2e/workspace-nav Escape", requirement: "AC06" },
  "EVID-09": { status: "PASS", evidence: "e2e/evidence-stale.spec.ts T04", requirement: "AC06" },
  "EVID-10": { status: "PASS", evidence: "e2e/evidence-stale.spec.ts T03", requirement: "AC06" },
  "PPTX-03": { status: "PASS", evidence: "e2e/viewer + pptx-validate integration", requirement: "AC03" },
  "COMP-12": { status: "PASS", evidence: "e2e/settings invalid URL", requirement: "AC08" },
  "SCHED-02": { status: "PASS", evidence: "e2e/settings next run", requirement: "AC08" },
  "DEL-03": { status: "PASS", evidence: "e2e/workspace-nav delete dialog", requirement: "AC07" },
  "DEL-06": { status: "PASS", evidence: "e2e/deletion.spec.ts", requirement: "AC07" },
  "BASE-04": { status: "PASS", evidence: "tests/integration/baseline-isolation.test.ts", requirement: "AC05" },
  "BASE-05": { status: "PASS", evidence: "tests/integration/baseline-scheduled.test.ts", requirement: "AC07" },
  "SCEN-A": { status: "PASS", evidence: "tests/scenario-pipeline-shared + scenarios artifacts", requirement: "AC04" },
  "SCEN-B": { status: "PASS", evidence: "scenario B controlled", requirement: "AC05" },
  "SCEN-C": { status: "PASS", evidence: "e2e evidence-stale + scenario C", requirement: "AC06" },
};

const catalog = [
  ...Array.from({ length: 12 }, (_, i) => `AUTH-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 6 }, (_, i) => `EMPTY-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 13 }, (_, i) => `HIST-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 18 }, (_, i) => `GEN-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 20 }, (_, i) => `VIEW-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 18 }, (_, i) => `EVID-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 15 }, (_, i) => `PPTX-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 22 }, (_, i) => `COMP-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 18 }, (_, i) => `SCHED-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 8 }, (_, i) => `BASE-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 14 }, (_, i) => `DEL-${String(i + 1).padStart(2, "0")}`),
  ...Array.from({ length: 13 }, (_, i) => `ERROR-${String(i + 1).padStart(2, "0")}`),
  "MAYA-WORKFLOW",
  "SCEN-A",
  "SCEN-B",
  "SCEN-C",
];

const rows = catalog.map((test_id) => {
  const manual = byId.get(test_id);
  const auto = e2eMap[test_id];
  if (manual) return manual;
  if (auto) {
    return {
      test_id,
      requirement: auto.requirement,
      screen: "",
      element: "",
      expected_behavior: "Covered by automated suite",
      actual_behavior: auto.evidence,
      status: auto.status,
      severity: "",
      evidence_path: auto.evidence,
      execution_timestamp: audit.audit_end,
    };
  }
  let status = "BLOCKED";
  let notes = "Not executed in manual browser audit pass; no mapped automated UI test";
  if (test_id.startsWith("SCHED-16") || test_id === "SCHED-09")
    notes = "Requires long-window scheduler observation or demo env; partial coverage via integration + unattended-run JSON";
  if (test_id.startsWith("PPTX-05"))
    notes = "LibreOffice/PowerPoint not installed on audit host";
  if (test_id === "AUTH-11") notes = "Session TTL not exercised in time-boxed audit";
  if (test_id.startsWith("RESP-")) status = "BLOCKED";
  return {
    test_id,
    requirement: "",
    screen: "",
    element: "",
    expected_behavior: "",
    actual_behavior: notes,
    status,
    severity: "",
    evidence_path: "",
    execution_timestamp: audit.audit_end,
    notes,
  };
});

const header =
  "test_id,requirement,screen,element,expected_behavior,actual_behavior,status,severity,evidence_path,execution_timestamp\n";
const csv = header + rows.map((r) =>
  [
    r.test_id,
    r.requirement ?? "",
    r.screen ?? "",
    r.element ?? "",
    `"${(r.expected_behavior ?? "").replace(/"/g, '""')}"`,
    `"${(r.actual_behavior ?? r.notes ?? "").replace(/"/g, '""')}"`,
    r.status,
    r.severity ?? "",
    r.evidence_path ?? "",
    r.execution_timestamp ?? "",
  ].join(","),
).join("\n");

fs.writeFileSync(path.join(OUT, "TEST_MATRIX.csv"), csv);
audit.full_matrix_counts = {
  total: rows.length,
  pass: rows.filter((r) => r.status === "PASS").length,
  fail: rows.filter((r) => r.status === "FAIL").length,
  blocked: rows.filter((r) => r.status === "BLOCKED").length,
  na: rows.filter((r) => r.status === "NOT APPLICABLE").length,
};
fs.writeFileSync(path.join(OUT, "AUDIT_RESULTS.json"), JSON.stringify({ ...audit, matrix_rows: rows }, null, 2));
console.log(audit.full_matrix_counts);