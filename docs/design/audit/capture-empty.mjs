import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "before");
const BASE = process.env.BRIEFLOOP_BASE_URL ?? "http://127.0.0.1:3060";
const PASSWORD = "mondaybrief";

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${BASE}/login`);
await page.getByLabel(/password/i).fill(PASSWORD);
await page.getByRole("button", { name: /sign in/i }).click();
await page.getByRole("button", { name: /generate briefing/i }).waitFor({ timeout: 15_000 });
await page.screenshot({ path: path.join(OUT, "02-empty-workspace-1440.png") });
await browser.close();