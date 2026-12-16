/**
 * Post-refinement screenshot capture.
 * Usage: BRIEFLOOP_BASE_URL=... node docs/design/audit/capture-ui-after.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "after");
const BASE = process.env.BRIEFLOOP_BASE_URL ?? "http://127.0.0.1:3010";
const PASSWORD = "mondaybrief";

fs.mkdirSync(OUT, { recursive: true });

let ids = {};
try {
  ids = JSON.parse(fs.readFileSync(path.join(process.cwd(), "e2e/fixtures/e2e-ids.json"), "utf8"));
} catch {
  console.warn("e2e-ids.json missing — run seed-e2e-presentation in E2E stack");
}

async function login(page) {
  await page.goto(`${BASE}/login`);
  await page.locator("#briefloop-password").fill(PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.getByRole("button", { name: /generate briefing/i }).waitFor({ timeout: 15_000 });
}

async function shot(page, file, viewport = { width: 1440, height: 900 }) {
  await page.setViewportSize(viewport);
  await page.screenshot({ path: path.join(OUT, file), fullPage: false });
}

const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();

await page.goto(`${BASE}/login`);
await shot(page, "01-login-1440.png");
await shot(page, "01-login-1280.png", { width: 1280, height: 800 });

await login(page);

// empty stack: skip if redirected (has fixtures)
await page.goto(`${BASE}/`);
if (page.url().includes("/briefings/")) {
  await shot(page, "03-workspace-history-1440.png");
  await shot(page, "03-workspace-history-1280.png", { width: 1280, height: 800 });
} else {
  await shot(page, "02-empty-workspace-1440.png");
}

const manualId = ids.manualPresentation;
if (manualId) {
  await page.goto(`${BASE}/briefings/${manualId}`);
  await page.getByRole("button", { name: /Slide 1:.*Summary/i }).click();
  await shot(page, "04-summary-slide-1440.png");
  await page.getByRole("button", { name: /Slide 2:/i }).click();
  await shot(page, "05-competitor-homepage-1440.png");
  await page.getByRole("button", { name: /Slide 5:.*Pricing/i }).click();
  await shot(page, "06-competitor-pricing-1440.png");
  await page.getByRole("button", { name: /view evidence/i }).first().click();
  await shot(page, "07-evidence-drawer-1440.png");
  await page.keyboard.press("Escape");
}

if (ids.stalePresentation) {
  await page.goto(`${BASE}/briefings/${ids.stalePresentation}`);
  await page.getByRole("button", { name: /Slide 7:.*Pricing/i }).click();
  await shot(page, "08-partial-stale-pricing-1440.png");
}

await page.goto(`${BASE}/`);
await page.evaluate(async () => {
  await fetch("/api/presentations", { method: "POST", headers: { Origin: window.location.origin } });
});
await page.waitForTimeout(400);
if (await page.getByText(/Generating your briefing/i).isVisible().catch(() => false)) {
  await shot(page, "09-generation-in-progress-1440.png");
} else {
  fs.writeFileSync(path.join(OUT, "09-generation-in-progress-NOT-CAPTURED.txt"), "Worker too fast");
}

await page.goto(`${BASE}/settings`);
await page.getByTestId("settings-ready").waitFor({ timeout: 15_000 });
await shot(page, "10-settings-overview-1440.png");
await shot(page, "11-competitor-settings-1440.png");
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await shot(page, "12-schedule-settings-1440.png");

if (manualId) {
  await page.goto(`${BASE}/briefings/${manualId}`);
  const row = page.locator("li").filter({
    has: page.locator(`a[href="/briefings/${manualId}"]`),
  });
  await row.getByRole("button", { name: /presentation actions/i }).click();
  await page.getByRole("button", { name: /^delete$/i }).click();
  await shot(page, "13-delete-confirmation-1440.png");
}

await page.goto(`${BASE}/`);
await shot(page, "15-multiple-presentations-1440.png");

if (ids.failedRun) {
  await page.goto(`${BASE}/`);
  await shot(page, "14-failed-run-sidebar-1440.png");
}

await browser.close();
console.log("After screenshots written to", OUT);