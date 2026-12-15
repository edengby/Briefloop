import fs from "node:fs";
import path from "node:path";
import pptxgen from "pptxgenjs";
import type { SlideModel } from "./slide-model";

export async function writePptx(model: SlideModel, outPath: string): Promise<void> {
  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_16x9";
  pptx.author = "Briefloop";

  for (const slide of model.slides) {
    const s = pptx.addSlide();
    if (slide.type === "summary") {
      s.addText(slide.title, { x: 0.5, y: 0.5, w: 9, fontSize: 24, bold: true });
      s.addText(slide.comparisonPeriod, { x: 0.5, y: 1.1, fontSize: 12, color: "666666" });
      const lines =
        slide.findings.length === 0
          ? slide.noVerifiedChanges
            ? "No verified relevant pricing changes in scoped comparison."
            : slide.baselineStatus === "first_run"
              ? "First run — baseline will be established after a scheduled weekly deck."
              : "Comparison unavailable or incomplete."
          : slide.findings
              .map((f) => {
                const c = f.change;
                if (c.kind === "price_change") {
                  return `${f.competitorName} ${c.planName}: $${c.previous.amount} → $${c.current.amount}`;
                }
                return `${f.competitorName}: ${c.kind}`;
              })
              .join("\n");
      s.addText(lines, { x: 0.5, y: 1.6, fontSize: 14, h: 3 });
      if (slide.partialWarning) {
        s.addText(`Note: ${slide.partialWarning}`, { x: 0.5, y: 4.5, fontSize: 11, color: "AA6600" });
      }
      continue;
    }
    s.addText(slide.competitorName, { x: 0.4, y: 0.3, fontSize: 22, bold: true });
    const statusLine = slide.freshnessLabel ?? slide.status;
    s.addText(`${slide.captureKind} · ${statusLine}`, { x: 0.4, y: 0.75, fontSize: 9, color: "666666" });
    s.addText(slide.sourceUrl, {
      x: 0.4,
      y: 0.95,
      fontSize: 9,
      color: "0563C1",
    });
    const planLines = slide.plans
      .map((p) => `${p.planName}: ${p.amountText} (${p.interval})`)
      .join("\n");
    s.addText(planLines || "No verified plans extracted", {
      x: 0.4,
      y: 1.2,
      fontSize: 12,
      h: 2,
    });
    if (slide.imagePath && fs.existsSync(slide.imagePath)) {
      s.addImage({ path: slide.imagePath, x: 5.2, y: 1.1, w: 4.2, h: 2.4 });
    }
  }

  const dir = path.dirname(outPath);
  fs.mkdirSync(dir, { recursive: true });
  await pptx.writeFile({ fileName: outPath });
}