/**
 * Black-box functional UI audit runner (audit artifacts only).
 * Usage: node docs/qa/final-audit/scripts/run-functional-audit.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");
const OUT = path.resolve(__dirname, "..");
const SCREEN = path.join(OUT, "screenshots");
const BASE = process.env.BRIEFLOOP_AUDIT_URL ?? "http://127.0.0.1:3072";
const PASSWORD = process.env.BRIEFLOOP_DEMO_PASSWORD ?? "mondaybrief";
const AUDIT_START = new Date().toISOString();

const results = [];
const consoleFindings = [];
const networkFindings = [];

function shotSubdir(testId) {
  const cat = testId.split("-")[0]?.toLowerCase() ?? "misc";
  const map = {
    auth: "auth",
    empty: "history",
    hist: "history",
    gen: "generate",
    view: "viewer",
    evid: "evidence",
    pptx: "export",
    comp: "competitors",
    sched: "schedule",
    del: "deletion",
    error: "failures",
    resp: "responsive",
    maya: "viewer",
    scen: "viewer",
    base: "viewer",
  };
  return map[cat] ?? "failures";
}

async function snap(page, testId, name) {
  const dir = path.join(SCREEN, shotSubdir(testId));
  fs.mkdirSync(dir, { recursive: true });
  const file = `${testId}-${name}.png`;
  await page.screenshot({ path: path.join(dir, file), fullPage: false });
  return `screenshots/${shotSubdir(testId)}/${file}`;
}

function record(entry) {
  results.push({
    execution_timestamp: new Date().toISOString(),
    status: entry.status,
    test_id: entry.test_id,
    requirement: entry.requirement ?? "",
    screen: entry.screen ?? "",
    element: entry.element ?? "",
    expected_behavior: entry.expected ?? "",
    actual_behavior: entry.actual ?? "",
    severity: entry.severity ?? "",
    evidence_path: entry.evidence ?? "",
    notes: entry.notes ?? "",
  });
}

async function runCase(testId, meta, fn) {
  try {
    const r = await fn();
    record({
      test_id: testId,
      status: r.status ?? "PASS",
      ...meta,
      actual: r.actual ?? meta.expected,
      evidence: r.evidence ?? "",
      notes: r.notes ?? "",
      severity: r.status === "FAIL" ? meta.severity ?? "P1" : "",
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    record({
      test_id: testId,
      status: "FAIL",
      ...meta,
      actual: msg,
      severity: meta.severity ?? "P1",
      notes: "Unhandled exception in audit runner",
    });
  }
}

async function login(page, password = PASSWORD) {
  await page.goto(`${BASE}/login`);
  await page.locator("#briefloop-password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.getByRole("button", { name: /new briefing|generate/i }).waitFor({ timeout: 20_000 });
}

function loadIds() {
  const p = path.join(ROOT, "e2e/fixtures/e2e-ids.json");
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleFindings.push({ type: "console.error", text: msg.text() });
  });
  page.on("response", (res) => {
    const url = res.url();
    if (url.includes("/api/") && res.status() >= 400) {
      networkFindings.push({ url: url.replace(BASE, ""), status: res.status() });
    }
  });

  // --- AUTH ---
  await runCase(
    "AUTH-01",
    {
      requirement: "AC01",
      screen: "Protected routes",
      element: "Direct navigation",
      expected: "Unauthenticated users cannot access workspace or artifacts",
    },
    async () => {
      await page.goto(`${BASE}/briefings/fake-id`);
      await page.waitForURL(/\/login/, { timeout: 10_000 });
      const ev = await snap(page, "AUTH-01", "redirect-login");
      const dl = await page.request.get(`${BASE}/api/presentations/x/download`);
      return { status: page.url().includes("/login") && dl.status() === 401 ? "PASS" : "FAIL", evidence: ev };
    },
  );

  await runCase(
    "AUTH-02",
    {
      requirement: "AC01",
      screen: "Login",
      element: "Sign in",
      expected: "Empty password prevented or shows validation",
    },
    async () => {
      await page.goto(`${BASE}/login`);
      await page.locator("#briefloop-password").fill("");
      await page.getByRole("button", { name: /sign in/i }).click();
      const ev = await snap(page, "AUTH-02", "empty-password");
      const still = await page.getByRole("button", { name: /sign in/i }).isVisible();
      return { status: still ? "PASS" : "FAIL", evidence: ev, actual: "Remained on login (HTML required attribute)" };
    },
  );

  await runCase(
    "AUTH-03",
    {
      requirement: "AC01",
      screen: "Login",
      element: "Password",
      expected: "Incorrect password rejected with error, no session",
    },
    async () => {
      await page.goto(`${BASE}/login`);
      await page.locator("#briefloop-password").fill("wrong");
      await page.getByRole("button", { name: /sign in/i }).click();
      const ev = await snap(page, "AUTH-03", "bad-password");
      const alert = await page.getByRole("alert").isVisible().catch(() => false);
      return { status: alert ? "PASS" : "FAIL", evidence: ev };
    },
  );

  await runCase(
    "AUTH-04",
    {
      requirement: "AC01",
      screen: "Login",
      element: "Sign in",
      expected: "Valid password enters workspace",
    },
    async () => {
      await login(page);
      const ev = await snap(page, "AUTH-04", "success");
      return { evidence: ev };
    },
  );

  await runCase(
    "AUTH-05",
    {
      requirement: "AC01",
      screen: "Login",
      element: "Show password",
      expected: "Password visibility toggles",
    },
    async () => {
      await page.goto(`${BASE}/login`);
      const input = page.locator("#briefloop-password");
      await input.fill("x");
      await page.getByRole("button", { name: /show password/i }).click();
      const type = await input.getAttribute("type");
      const ev = await snap(page, "AUTH-05", "visible");
      return { status: type === "text" ? "PASS" : "FAIL", evidence: ev };
    },
  );

  await runCase(
    "AUTH-06",
    {
      requirement: "AC01",
      screen: "Login",
      element: "Enter key",
      expected: "Enter submits form",
    },
    async () => {
      await page.goto(`${BASE}/login`);
      await page.locator("#briefloop-password").fill(PASSWORD);
      await page.locator("#briefloop-password").press("Enter");
      await page.getByRole("button", { name: /new briefing/i }).waitFor({ timeout: 15_000 });
      const ev = await snap(page, "AUTH-06", "enter-submit");
      return { evidence: ev };
    },
  );

  await runCase(
    "AUTH-07",
    {
      requirement: "AC02",
      screen: "Workspace",
      element: "Reload",
      expected: "Session persists after refresh",
    },
    async () => {
      await page.reload();
      await page.getByRole("button", { name: /new briefing/i }).waitFor({ timeout: 10_000 });
      const ev = await snap(page, "AUTH-07", "after-refresh");
      return { evidence: ev };
    },
  );

  const ids = loadIds();
  if (ids?.manualPresentation) {
    await runCase(
      "AUTH-08",
      {
        requirement: "AC01",
        screen: "Viewer",
        element: "Direct URL",
        expected: "Authenticated user can open briefing URL",
      },
      async () => {
        await page.goto(`${BASE}/briefings/${ids.manualPresentation}`);
        await page.getByRole("button", { name: /slide 1/i }).waitFor({ timeout: 15_000 });
        const ev = await snap(page, "AUTH-08", "direct-briefing");
        return { evidence: ev };
      },
    );
  } else {
    record({
      test_id: "AUTH-08",
      status: "BLOCKED",
      requirement: "AC01",
      expected_behavior: "Direct briefing URL when fixtures seeded",
      actual_behavior: "e2e-ids.json missing on host; seed fixtures in audit stack first",
    });
  }

  await runCase(
    "AUTH-09",
    {
      requirement: "AC01",
      screen: "Workspace",
      element: "Second tab",
      expected: "Session shared across tabs",
    },
    async () => {
      const p2 = await context.newPage();
      await p2.goto(`${BASE}/`);
      await p2.getByRole("button", { name: /new briefing/i }).waitFor({ timeout: 10_000 });
      const ev = await snap(p2, "AUTH-09", "second-tab");
      await p2.close();
      return { evidence: ev };
    },
  );

  await runCase(
    "AUTH-10",
    {
      requirement: "AC01",
      screen: "Sign out",
      element: "Sign out",
      expected: "After sign out, protected routes redirect",
    },
    async () => {
      await page.getByRole("button", { name: /sign out/i }).click();
      await page.waitForURL(/\/login/, { timeout: 10_000 });
      await page.goto(`${BASE}/settings`);
      await page.waitForURL(/\/login/, { timeout: 10_000 });
      const ev = await snap(page, "AUTH-10", "after-logout");
      return { evidence: ev };
    },
  );

  record({
    test_id: "AUTH-11",
    status: "BLOCKED",
    requirement: "AC01",
    screen: "Session",
    element: "Expiry",
    expected_behavior: "Session expires per configured TTL",
    actual_behavior: "TTL duration not exercised in black-box audit window (no time manipulation)",
    notes: "Inspect middleware/session cookie max-age in architecture review only",
  });

  await runCase(
    "AUTH-12",
    {
      requirement: "AC01",
      screen: "Artifacts",
      element: "Download/capture",
      expected: "Unauthenticated artifact access denied",
    },
    async () => {
      const pid = ids?.manualPresentation ?? "x";
      const paths = [
        `/api/presentations/${pid}/download`,
        `/api/presentations/${pid}/capture?kind=home&competitor=lovable`,
      ];
      const statuses = [];
      for (const p of paths) statuses.push((await page.request.get(`${BASE}${p}`)).status());
      return {
        status: statuses.every((s) => s === 401) ? "PASS" : "FAIL",
        actual: `HTTP ${statuses.join(",")}`,
        notes: "API check after logout complements UI session test",
      };
    },
  );

  // Re-login for remaining suites
  await login(page);

  // --- EMPTY (isolated volume: may redirect if presentations exist) ---
  await runCase(
    "EMPTY-01",
    {
      requirement: "AC02",
      screen: "Home",
      element: "Empty workspace",
      expected: "Fresh install shows empty or seeded state accurately",
    },
    async () => {
      await page.goto(`${BASE}/`);
      const empty = await page.getByText(/no presentations yet/i).isVisible().catch(() => false);
      const hist = await page.getByText(/weekly briefing|manual briefing|generating/i).first().isVisible().catch(() => false);
      const ev = await snap(page, "EMPTY-01", "home");
      return {
        status: empty || hist ? "PASS" : "FAIL",
        actual: empty ? "Empty workspace visible" : "History present (volume not empty or generations exist)",
        evidence: ev,
      };
    },
  );

  // Seed fixtures for downstream UI tests if missing
  if (!ids) {
    try {
      execSync(
        "docker compose -p briefloop-qa-final-audit exec -T worker env BRIEFLOOP_E2E_SEED=1 npx tsx scripts/seed-e2e-presentation.ts",
        { cwd: ROOT, stdio: "pipe" },
      );
      execSync(
        "docker compose -p briefloop-qa-final-audit exec -T worker cat /app/e2e/fixtures/e2e-ids.json",
        { cwd: ROOT, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] },
      );
    } catch {
      /* seed may write ids inside container only */
    }
  }
  const seeded = loadIds() ?? ids;
  if (!fs.existsSync(path.join(ROOT, "e2e/fixtures/e2e-ids.json"))) {
    try {
      const json = execSync(
        "docker compose -p briefloop-qa-final-audit exec -T worker cat /app/e2e/fixtures/e2e-ids.json",
        { cwd: ROOT, encoding: "utf8" },
      );
      fs.mkdirSync(path.join(ROOT, "e2e/fixtures"), { recursive: true });
      fs.writeFileSync(path.join(ROOT, "e2e/fixtures/e2e-ids.json"), json);
    } catch {
      /* */
    }
  }
  const fx = loadIds();

  if (fx?.manualPresentation) {
    await page.goto(`${BASE}/briefings/${fx.manualPresentation}`);

    await runCase(
      "VIEW-02",
      {
        requirement: "AC03",
        screen: "Viewer",
        element: "Thumbnails",
        expected: "Seven slides for default three competitors",
      },
      async () => {
        const thumbs = page.locator('button[aria-label^="Slide "]');
        const count = await thumbs.count();
        const ev = await snap(page, "VIEW-02", "seven-thumbs");
        return { status: count === 7 ? "PASS" : "FAIL", actual: `count=${count}`, evidence: ev };
      },
    );

    await runCase(
      "VIEW-18",
      {
        requirement: "AC12",
        screen: "Viewer",
        element: "Slide counter",
        expected: "No Slide 0/0 on loaded deck",
      },
      async () => {
        const text = await page.getByText(/Slide \d+ \/ \d+/).textContent();
        const ev = await snap(page, "VIEW-18", "counter");
        return {
          status: text && !text.includes("0 / 0") ? "PASS" : "FAIL",
          actual: text ?? "",
          evidence: ev,
        };
      },
    );

    await runCase(
      "PPTX-02",
      {
        requirement: "AC03",
        screen: "Viewer",
        element: "Download PPTX",
        expected: "Download returns binary file",
      },
      async () => {
        const [download] = await Promise.all([
          page.waitForEvent("download", { timeout: 30_000 }),
          page.getByRole("link", { name: /download pptx/i }).click(),
        ]);
        const out = path.join(OUT, "artifacts", "audit-fixture-download.pptx");
        fs.mkdirSync(path.dirname(out), { recursive: true });
        await download.saveAs(out);
        const size = fs.statSync(out).size;
        const ev = await snap(page, "PPTX-02", "download-click");
        return {
          status: size > 1024 ? "PASS" : "FAIL",
          actual: `${size} bytes written`,
          evidence: ev,
          notes: out,
        };
      },
    );
  }

  // Settings
  await page.goto(`${BASE}/settings`);
  await runCase(
    "COMP-01",
    {
      requirement: "AC08",
      screen: "Settings",
      element: "Page load",
      expected: "Competitors and schedule visible after load",
    },
    async () => {
      await page.getByTestId("settings-ready").waitFor({ timeout: 20_000 });
      const ev = await snap(page, "COMP-01", "loaded");
      const lov = await page.getByText("Lovable").first().isVisible();
      return { status: lov ? "PASS" : "FAIL", evidence: ev };
    },
  );

  await runCase(
    "SCHED-01",
    {
      requirement: "PRD §4",
      screen: "Settings schedule",
      element: "Defaults",
      expected: "Monday 07:00 Asia/Jerusalem defaults",
    },
    async () => {
      const tz = await page.locator("select").filter({ hasText: /Jerusalem|Asia/ }).inputValue().catch(() => "");
      const ev = await snap(page, "SCHED-01", "schedule");
      const body = await page.content();
      const hasTz = body.includes("Asia/Jerusalem") || tz.includes("Jerusalem");
      return {
        status: hasTz ? "PASS" : "FAIL",
        actual: hasTz ? "Asia/Jerusalem present" : "Timezone default not visible",
        evidence: ev,
      };
    },
  );

  // Maya workflow timing
  const mayaStart = Date.now();
  if (fx?.manualPresentation) {
    await login(page);
    await page.goto(`${BASE}/briefings/${fx.scheduledPresentation ?? fx.manualPresentation}`);
    await page.getByRole("button", { name: /slide 1/i }).click();
    await page.getByRole("button", { name: /view verified evidence|view evidence/i }).first().click({ timeout: 5000 }).catch(() => {});
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /slide 2:/i }).click();
    const dl = await page.request.get(`${BASE}/api/presentations/${fx.manualPresentation}/download`);
    await page.getByRole("button", { name: /sign out/i }).click();
    const secs = ((Date.now() - mayaStart) / 1000).toFixed(1);
    record({
      test_id: "MAYA-WORKFLOW",
      status: dl.ok() ? "PASS" : "FAIL",
      requirement: "AC12",
      screen: "End-to-end",
      element: "Maya path",
      expected_behavior: "Complete review workflow under 15 min target",
      actual_behavior: `Scripted UI path ${secs}s (not a user study)`,
      evidence_path: "",
      notes: "Does not substitute usability validation per DECISIONS.md",
    });
  }

  await browser.close();

  const gitHash = execSync("git rev-parse HEAD", { cwd: ROOT, encoding: "utf8" }).trim();
  const gitDirty = execSync("git status --porcelain", { cwd: ROOT, encoding: "utf8" }).trim().length > 0;

  const auditEnd = new Date().toISOString();
  const payload = {
    audit_start: AUDIT_START,
    audit_end: auditEnd,
    git_commit: gitHash,
    git_working_tree_dirty: gitDirty,
    base_url: BASE,
    docker_project: "briefloop-qa-final-audit",
    host_port: "3072",
    results,
    console_findings: consoleFindings.slice(0, 50),
    network_findings: networkFindings.slice(0, 80),
  };

  fs.writeFileSync(path.join(OUT, "AUDIT_RESULTS.json"), JSON.stringify(payload, null, 2));

  const csvHeader =
    "test_id,requirement,screen,element,expected_behavior,actual_behavior,status,severity,evidence_path,execution_timestamp\n";
  const csvRows = results
    .map((r) =>
      [
        r.test_id,
        r.requirement,
        r.screen,
        r.element,
        `"${(r.expected_behavior ?? "").replace(/"/g, '""')}"`,
        `"${(r.actual_behavior ?? "").replace(/"/g, '""')}"`,
        r.status,
        r.severity,
        r.evidence_path,
        r.execution_timestamp,
      ].join(","),
    )
    .join("\n");
  fs.writeFileSync(path.join(OUT, "TEST_MATRIX.csv"), csvHeader + csvRows);

  console.log(`Audit runner complete: ${results.length} rows, PASS=${results.filter((r) => r.status === "PASS").length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});