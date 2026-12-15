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
    if (slide.type === "title") {
      s.addText(slide.title, { x: 0.5, y: 1, w: 9, fontSize: 28, bold: true });
      s.addText(slide.subtitle, { x: 0.5, y: 1.7, fontSize: 14, color: "666666" });
      continue;
    }
    s.addText(slide.competitorName, { x: 0.4, y: 0.3, fontSize: 22, bold: true });
    s.addText(`${slide.captureKind}: ${slide.sourceUrl}`, {
      x: 0.4,
      y: 0.75,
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