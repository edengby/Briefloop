/** Export deck visuals: seven viewer frames + contact sheet (PPTX binary not rasterized on this host). */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "before", "pptx-slides");
const BASE = process.env.BRIEFLOOP_BASE_URL ?? "http://127.0.0.1:3061";
const ids = JSON.parse(fs.readFileSync(path.join(process.cwd(), "e2e/fixtures/e2e-ids.json"), "utf8"));

fs.mkdirSync(OUT, { recursive: true });
const srcPptx = path.join(process.cwd(), "fixtures/proof-output/proof-briefing.pptx");
fs.copyFileSync(srcPptx, path.join(__dirname, "before", "proof-briefing-export.pptx"));

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${BASE}/login`);
await page.getByLabel(/password/i).fill("mondaybrief");
await page.getByRole("button", { name: /sign in/i }).click();
await page.getByRole("button", { name: /generate briefing/i }).waitFor();
await page.goto(`${BASE}/briefings/${ids.manualPresentation}`);

const files = [];
for (let i = 1; i <= 7; i++) {
  await page.getByRole("button", { name: `Slide ${i}`, exact: true }).click();
  const file = `pptx-slide-${String(i).padStart(2, "0")}.png`;
  await page.screenshot({ path: path.join(OUT, file) });
  files.push(path.join(OUT, file));
}
await browser.close();

const contact = path.join(__dirname, "audit", "contact-sheet.png");
const montageIn = files.map((f) => `"${f}"`).join(" ");
execSync(
  `magick montage ${files.map((f) => `"${f}"`).join(" ")} -tile 4x2 -geometry 320x180+8+8 -background "#1a1f2e" "${contact}"`,
  { stdio: "inherit" },
);
console.log("Slides + contact sheet written");