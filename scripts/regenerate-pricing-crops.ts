import fs from "node:fs";
import path from "node:path";
import { cropPricingPresentationScreenshot } from "@/src/collectors/pricing-region";

const runDir = process.argv[2];
if (!runDir) {
  console.error("Usage: npx tsx scripts/regenerate-pricing-crops.ts <artifact-run-dir>");
  process.exit(1);
}

const competitors = ["lovable", "bolt", "replit"];

async function main() {
  for (const id of competitors) {
    const dir = path.join(runDir, id);
    const full = path.join(dir, "pricing-full.png");
    const htmlPath = path.join(dir, "pricing.html");
    if (!fs.existsSync(full) || !fs.existsSync(htmlPath)) {
      console.warn(`skip ${id}: missing full png or html`);
      continue;
    }
    const html = fs.readFileSync(htmlPath, "utf8");
    const display = path.join(dir, "pricing-display.png");
    const overlay = path.join(dir, "pricing-region-overlay.png");
    const meta = await cropPricingPresentationScreenshot({
      fullScreenshotPath: full,
      displayOutPath: display,
      html,
      competitorId: id,
      overlayOutPath: overlay,
    });
    console.log(
      `${id}: ${meta.method} y=${meta.yStart?.toFixed(3) ?? "-"}..${meta.yEnd?.toFixed(3) ?? "-"}`,
    );
  }
}

void main();