/**
 * Seven viewer frames from fixture briefing + montage contact sheet.
 * Usage: BRIEFLOOP_BASE_URL=http://127.0.0.1:3061 node docs/design/audit/capture-pptx-contact-after.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "after", "pptx-slides");
const BASE = process.env.BRIEFLOOP_BASE_URL ?? "http://127.0.0.1:3061";
const ids = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "e2e/fixtures/e2e-ids.json"), "utf8"),
);

fs.mkdirSync(OUT, { recursive: true });

const fixturePptx = path.join(__dirname, "after", "e2e-seven-slide-fixture.pptx");
if (!fs.existsSync(fixturePptx)) {
  console.warn("Missing e2e-seven-slide-fixture.pptx — copy from seeded Docker artifact first");
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${BASE}/login`);
await page.locator("#briefloop-password").fill("mondaybrief");
await page.getByRole("button", { name: /sign in/i }).click();
await page.getByRole("button", { name: /generate briefing/i }).waitFor({ timeout: 15_000 });
await page.goto(`${BASE}/briefings/${ids.manualPresentation}`);
await page.getByRole("button", { name: /slide 1:/i }).waitFor({ timeout: 15_000 });

const files = [];
for (let i = 1; i <= 7; i++) {
  await page.getByRole("button", { name: new RegExp(`^Slide ${i}:`, "i") }).click();
  const file = `pptx-slide-${String(i).padStart(2, "0")}.png`;
  await page.screenshot({ path: path.join(OUT, file) });
  files.push(path.join(OUT, file));
}
await browser.close();

const contact = path.join(__dirname, "after", "contact-sheet-after.png");
try {
  execSync(
    `magick montage ${files.map((f) => `"${f}"`).join(" ")} -tile 4x2 -geometry 320x180+8+8 -background "#FBFAF8" "${contact}"`,
    { stdio: "inherit" },
  );
  console.log("Contact sheet:", contact);
} catch {
  console.warn("ImageMagick montage unavailable — slide PNGs still in", OUT);
}