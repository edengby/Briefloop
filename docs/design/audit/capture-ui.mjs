/**
 * Design audit screenshot capture (read-only; does not modify app code).
 * Usage: BRIEFLOOP_BASE_URL=... node docs/design/audit/capture-ui.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "before");
const BASE = process.env.BRIEFLOOP_BASE_URL ?? "http://127.0.0.1:3061";
const PASSWORD = "mondaybrief";

fs.mkdirSync(OUT, { recursive: true });

const ids = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "e2e/fixtures/e2e-ids.json"), "utf8"),
);

async function login(page) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel(/password/i).fill(PASSWORD);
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

// 01 login
await page.goto(`${BASE}/login`);
await shot(page, "01-login-1440.png");
await shot(page, "01-login-1280.png", { width: 1280, height: 800 });

await login(page);

// 03 history / workspace
await page.goto(`${BASE}/`);
await shot(page, "03-workspace-history-1440.png");
await shot(page, "03-workspace-history-1280.png", { width: 1280, height: 800 });

const manualId = ids.manualPresentation;
await page.goto(`${BASE}/briefings/${manualId}`);

// 04 summary slide 1
await page.getByRole("button", { name: "Slide 1", exact: true }).click();
await shot(page, "04-summary-slide-1440.png");

// 05 lovable home slide 2
await page.getByRole("button", { name: "Slide 2", exact: true }).click();
await shot(page, "05-competitor-homepage-1440.png");

// 06 replit pricing slide 5 (unavailable)
await page.getByRole("button", { name: "Slide 5", exact: true }).click();
await shot(page, "06-competitor-pricing-1440.png");

// 07 evidence pricing open
await page.getByRole("button", { name: /view extraction evidence/i }).click();
await shot(page, "07-evidence-dialog-open-1440.png");

// 08 partial / stale briefing
await page.goto(`${BASE}/briefings/${ids.stalePresentation}`);
await page.getByRole("button", { name: "Slide 7", exact: true }).click();
await shot(page, "08-partial-stale-pricing-1440.png");

// 09 generation in progress
await page.goto(`${BASE}/`);
await page.evaluate(async () => {
  await fetch("/api/presentations", { method: "POST", headers: { Origin: window.location.origin } });
});
await page.waitForTimeout(500);
const progress = page.getByText(/Generating briefing/i);
if (await progress.isVisible().catch(() => false)) {
  await shot(page, "09-generation-in-progress-1440.png");
} else {
  fs.writeFileSync(
    path.join(OUT, "09-generation-in-progress-NOT-CAPTURED.txt"),
    "Generation banner not visible within 500ms; worker may have completed too quickly on this host.",
  );
}

// 10-12 settings
await page.goto(`${BASE}/settings`);
await shot(page, "10-settings-overview-1440.png");
await page.getByRole("button", { name: /edit/i }).first().click();
await shot(page, "11-competitor-management-1440.png");
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await shot(page, "12-schedule-settings-1440.png");

// 13 delete — UI before native confirm
await page.goto(`${BASE}/`);
await page.getByRole("button", { name: "Delete" }).first().click();
await page.waitForTimeout(300);
await shot(page, "13-delete-confirmation-triggered-1440.png");

// 14 failed — scan list for failed status
await page.goto(`${BASE}/`);
const failedVisible = await page.getByText(/\bfailed\b/i).first().isVisible().catch(() => false);
if (!failedVisible) {
  fs.writeFileSync(
    path.join(OUT, "14-failed-run-NOT-AVAILABLE.txt"),
    "No presentation with status 'failed' in isolated E2E workspace. Fixture seed uses completed/partial only.",
  );
} else {
  await shot(page, "14-failed-run-state-1440.png");
}

// 15 multiple items (same as 03 if 3+ rows)
await shot(page, "15-multiple-presentations-1440.png");

await browser.close();
console.log("Wrote screenshots to", OUT);