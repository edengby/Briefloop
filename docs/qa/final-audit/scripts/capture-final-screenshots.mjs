/**
 * Final release screenshots (01–17) — wait for loaded states.
 * BRIEFLOOP_BASE_URL=http://127.0.0.1:3072 node docs/qa/final-audit/scripts/capture-final-screenshots.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "..", "screenshots", "final");
const BASE = process.env.BRIEFLOOP_BASE_URL ?? "http://127.0.0.1:3072";
const PASSWORD = "mondaybrief";

fs.mkdirSync(OUT, { recursive: true });

const ids = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "e2e/fixtures/e2e-ids.json"), "utf8"),
);

async function login(page) {
  await page.goto(`${BASE}/login`);
  await page.locator("#briefloop-password").fill(PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.getByRole("button", { name: /new briefing|generate/i }).waitFor({ timeout: 20_000 });
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, name), fullPage: false });
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(`${BASE}/login`);
await shot(page, "01-login.png");

await login(page);

await page.goto(`${BASE}/`);
if (await page.getByText(/no presentations yet/i).isVisible().catch(() => false)) {
  await shot(page, "02-empty-workspace.png");
} else {
  await page.waitForURL(/\/briefings\//, { timeout: 10_000 }).catch(() => {});
  await shot(page, "03-workspace-live.png");
}

const liveId =
  process.env.BRIEFLOOP_LIVE_PRESENTATION_ID ??
  (await page.evaluate(async () => {
    const r = await fetch("/api/presentations");
    const j = await r.json();
    const row = j.presentations.find((p) => p.hasDeck && p.kind === "manual" && !String(p.id).startsWith("e2e"));
    return row?.id ?? null;
  }));

const presId = liveId ?? ids.manualPresentation;
await page.goto(`${BASE}/briefings/${presId}`);
await expectLoaded(page);
await page.getByRole("button", { name: /slide 1:/i }).click();
await shot(page, "04-summary-slide.png");
await page.getByRole("button", { name: /slide 2:/i }).click();
await expectLoaded(page);
await shot(page, "05-homepage-capture.png");
await page.getByRole("button", { name: /slide 3:.*pricing/i }).click();
await expectLoaded(page);
await shot(page, "06-pricing-capture.png");
await page.getByRole("button", { name: /view evidence/i }).first().click();
await page.getByRole("dialog", { name: /evidence/i }).waitFor();
await shot(page, "07-evidence-drawer.png");
await page.keyboard.press("Escape");

await page.goto(`${BASE}/briefings/${ids.manualPresentation}`);
await page.getByRole("button", { name: /slide 5:.*replit.*pricing/i }).click();
await expectLoaded(page);
await shot(page, "08-unavailable-source.png");

await page.goto(`${BASE}/briefings/${ids.stalePresentation}`);
await page.getByRole("button", { name: /slide 7:.*bolt.*pricing/i }).click();
await expectLoaded(page);
await shot(page, "09-stale-fallback.png");

await page.goto(`${BASE}/`);
await page.evaluate(async () => {
  await fetch("/api/presentations", { method: "POST", headers: { Origin: window.location.origin } });
});
await page.getByText(/generating your briefing/i).waitFor({ timeout: 15_000 }).catch(() => {});
if (await page.getByText(/generating your briefing/i).isVisible()) {
  await shot(page, "10-generation-progress.png");
}

await page.goto(`${BASE}/settings`);
await page.getByTestId("settings-ready").waitFor({ timeout: 20_000 });
await shot(page, "11-settings-loaded.png");
await page.getByRole("button", { name: /add competitor/i }).first().click();
await shot(page, "12-add-competitor-dialog.png");
await page.getByRole("button", { name: /^cancel$/i }).click();
await page.getByLabel(/edit lovable/i).click();
await shot(page, "13-edit-competitor-dialog.png");
await page.getByRole("button", { name: /^cancel$/i }).click();
await page.getByRole("button", { name: /save schedule/i }).click();
await page.waitForTimeout(500);
await shot(page, "14-schedule-save.png");

await page.goto(`${BASE}/briefings/${ids.manualPresentation}`);
const row = page.locator("li").filter({ has: page.locator(`a[href="/briefings/${ids.manualPresentation}"]`) });
await row.getByRole("button", { name: /presentation actions/i }).click();
await page.getByRole("button", { name: /^delete$/i }).click();
await shot(page, "15-delete-confirm.png");
await page.getByRole("button", { name: /^cancel$/i }).click();

await page.goto(`${BASE}/briefings/${ids.scheduledPresentation}`);
await shot(page, "16-scheduled-no-delete-menu.png");

await page.goto(`${BASE}/`);
const failed = page.locator("li").filter({ hasText: /failed/i }).first();
if (await failed.isVisible().catch(() => false)) {
  await shot(page, "17-failed-run-sidebar.png");
}

await browser.close();
console.log("Final screenshots in", OUT);

async function expectLoaded(page) {
  await page.getByText(/loading presentation/i).waitFor({ state: "hidden", timeout: 20_000 }).catch(() => {});
  await page.getByText(/Slide \d+ \/ \d+/i).waitFor({ timeout: 20_000 });
}