import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import pptxgen from "pptxgenjs";
import { PATHS, ensureDir } from "../paths.js";
import type { SnapshotBundle } from "../snapshots/store.js";
import { isoNow } from "../util/ids.js";

function findScreenshot(competitorId: string, kind: string): string | undefined {
  const dir = join(PATHS.screenshots, competitorId);
  if (!existsSync(dir)) return undefined;
  const files = readdirSync(dir);
  const prefer = files.filter((f) => f.includes(kind) && f.includes("viewport"));
  const element = files.filter((f) => f.includes(kind) && f.includes("element"));
  const pick = element[element.length - 1] ?? prefer[prefer.length - 1] ?? files[files.length - 1];
  return pick ? join(dir, pick) : undefined;
}

export async function generateMondayBriefPptx(
  snapshots: SnapshotBundle[],
  outName?: string,
): Promise<string> {
  ensureDir(PATHS.presentations);
  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_16x9";
  pptx.author = "Brightloop Feasibility";

  const title = pptx.addSlide();
  title.addText("Monday Brief — Competitor Snapshot", {
    x: 0.5,
    y: 1,
    w: 9,
    fontSize: 28,
    bold: true,
  });
  title.addText(`Collected: ${snapshots[0]?.collectedAt ?? isoNow()}`, {
    x: 0.5,
    y: 1.8,
    fontSize: 14,
    color: "666666",
  });
  title.addText("Evidence-backed pricing with source links. Missing fields marked explicitly.", {
    x: 0.5,
    y: 2.4,
    fontSize: 12,
  });

  for (const snap of snapshots) {
    const slide = pptx.addSlide();
    slide.addText(snap.competitorId.toUpperCase(), {
      x: 0.4,
      y: 0.3,
      fontSize: 22,
      bold: true,
    });
    slide.addText(`Homepage: ${snap.homepageUrl}`, {
      x: 0.4,
      y: 0.75,
      fontSize: 9,
      color: "0563C1",
    });
    slide.addText(`Pricing: ${snap.pricingUrl}`, {
      x: 0.4,
      y: 1.05,
      fontSize: 9,
      color: "0563C1",
    });

    const homeImg = findScreenshot(snap.competitorId, "homepage");
    const priceImg = findScreenshot(snap.competitorId, "pricing");
    if (homeImg && existsSync(homeImg)) {
      slide.addImage({ path: homeImg, x: 0.4, y: 1.35, w: 4.5, h: 2.5 });
    } else {
      slide.addText("[Homepage screenshot missing]", { x: 0.4, y: 2, fontSize: 10, color: "CC0000" });
    }
    if (priceImg && existsSync(priceImg)) {
      slide.addImage({ path: priceImg, x: 5.1, y: 1.35, w: 4.5, h: 2.5 });
    } else {
      slide.addText("[Pricing screenshot missing]", { x: 5.1, y: 2, fontSize: 10, color: "CC0000" });
    }

    const bullets: { text: string; options?: { bullet?: boolean; breakLine?: boolean } }[] = [];
    if (snap.pricing.length === 0) {
      bullets.push({ text: "UNCERTAIN: No pricing plans extracted — verify manually", options: { bullet: true } });
    }
    for (const plan of snap.pricing.slice(0, 6)) {
      let line = `${plan.planName}: `;
      if (plan.price.kind === "known") {
        line += `${plan.price.currency} ${plan.price.amount} (${plan.price.interval}) — ${plan.sourceUrl}`;
      } else if (plan.price.kind === "contact_sales") {
        line += `Contact sales — ${plan.sourceUrl}`;
      } else {
        line += `Unknown — ${plan.sourceUrl}`;
      }
      bullets.push({ text: line, options: { bullet: true } });
    }
    slide.addText(bullets, { x: 0.4, y: 4.0, w: 9.2, fontSize: 9 });
  }

  const file = join(
    PATHS.presentations,
    outName ?? `monday-brief-sample-${new Date().toISOString().slice(0, 10)}.pptx`,
  );
  await pptx.writeFile({ fileName: file });
  return file;
}