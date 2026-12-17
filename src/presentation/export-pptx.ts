import fs from "node:fs";
import path from "node:path";
import pptxgen from "pptxgenjs";
import { presentationSourceUrl } from "@/lib/source-url";
import type { PricingPlanRow } from "@/src/core/pricing";
import { containRect, readPngDimensions } from "@/src/presentation/png-dimensions";
import type { SlideModel } from "./slide-model";

function formatPlanLine(p: PricingPlanRow): string {
  const basis =
    p.billingBasis === "per_seat"
      ? ", per seat"
      : p.billingBasis === "flat_monthly"
        ? ", flat monthly"
        : "";
  return `${p.planName}: ${p.amountText} (${p.interval}${basis})`;
}

const CHARCOAL = "252525";
const MUTED = "696560";
const ORANGE = "F47B32";
const LINK = "3656BD";
const WARNING = "A66117";
const ERROR = "B83232";

export async function writePptx(model: SlideModel, outPath: string): Promise<void> {
  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_16x9";
  pptx.author = "briefloop";
  pptx.title = model.title;
  pptx.company = "Brightloop";

  for (const slide of model.slides) {
    const s = pptx.addSlide();
    s.background = { color: "FFFFFF" };

    s.addText("briefloop", {
      x: 0.45,
      y: 5.15,
      w: 2,
      fontSize: 9,
      color: MUTED,
      italic: true,
    });

    if (slide.type === "summary") {
      s.addShape(pptx.ShapeType.rect, {
        x: 0.45,
        y: 0.35,
        w: 0.08,
        h: 0.9,
        fill: { color: ORANGE },
      });
      s.addText(slide.title, { x: 0.58, y: 0.38, w: 9, fontSize: 26, bold: true, color: CHARCOAL });
      s.addText(slide.comparisonPeriod, {
        x: 0.58,
        y: 0.95,
        w: 9,
        fontSize: 12,
        color: MUTED,
      });
      s.addText(`Generated ${slide.generatedAt.slice(0, 10)}`, {
        x: 0.58,
        y: 1.18,
        w: 9,
        fontSize: 9,
        color: MUTED,
      });
      s.addText("Pricing changes", {
        x: 0.55,
        y: 1.55,
        w: 4.2,
        fontSize: 9,
        bold: true,
        color: MUTED,
      });
      const changeBody =
        slide.findings.length === 0
          ? slide.baselineStatus === "first_run"
            ? "No weekly baseline yet — next scheduled briefing establishes comparison context."
            : slide.noVerifiedChanges
              ? "No relevant verified pricing changes in this comparison period."
              : "Comparison could not be completed with verified pricing evidence."
          : slide.findings
              .map((f) => {
                const c = f.change;
                if (c.kind === "price_change") {
                  return `${f.competitorName} · ${c.planName}: ${c.previous.currency} ${c.previous.amount}/${c.previous.interval} → ${c.current.currency} ${c.current.amount}/${c.current.interval}`;
                }
                return `${f.competitorName}: ${c.kind.replace("_", " ")} (${c.planName})`;
              })
              .join("\n");
      const findingLinks = slide.findings
        .map((f, i) => {
          const url = f.sourceUrl ? presentationSourceUrl(f.sourceUrl, f.sourceUrl) : null;
          if (!url) return null;
          const c = f.change;
          const label =
            c.kind === "price_change"
              ? `${f.competitorName} · ${c.planName} source`
              : `${f.competitorName} · ${c.planName} evidence`;
          return { text: `${i + 1}. ${label}`, url };
        })
        .filter(Boolean) as { text: string; url: string }[];
      s.addText(changeBody, {
        x: 0.55,
        y: 1.78,
        w: 4.35,
        fontSize: 12,
        h: 2.6,
        color: CHARCOAL,
        valign: "top",
      });
      findingLinks.forEach((link, i) => {
        s.addText(link.text, {
          x: 0.55,
          y: 4.45 + i * 0.22,
          w: 4.35,
          fontSize: 9,
          color: LINK,
          hyperlink: { url: link.url },
        });
      });
      s.addText("Coverage & limitations", {
        x: 5.05,
        y: 1.55,
        w: 4.2,
        fontSize: 9,
        bold: true,
        color: MUTED,
      });
      const gapBlock =
        slide.coverageGaps && slide.coverageGaps.length > 0
          ? slide.coverageGaps.map((g) => `• ${g}`).join("\n")
          : "";
      const limitLines = [
        slide.partialWarning ?? "All configured competitors included in this run.",
        ...(slide.baselineStatus === "first_run" && slide.findings.length === 0
          ? ["Baseline comparison not available for this briefing."]
          : []),
        gapBlock,
      ]
        .filter(Boolean)
        .join("\n");
      s.addText(limitLines, {
        x: 5.05,
        y: 1.78,
        w: 4.35,
        fontSize: 11,
        h: 2.6,
        color: MUTED,
        valign: "top",
      });
      if (slide.marketActivityThisWeek && slide.marketActivityThisWeek.length > 0) {
        const lines = slide.marketActivityThisWeek
          .slice(0, 6)
          .map((e) => `${e.competitorName}: ${e.description}`);
        s.addText("Market activity this week", {
          x: 0.55,
          y: 4.25,
          w: 8.8,
          fontSize: 9,
          bold: true,
          color: MUTED,
        });
        s.addText(lines.join("\n"), {
          x: 0.55,
          y: 4.45,
          w: 8.8,
          h: 0.75,
          fontSize: 10,
          color: CHARCOAL,
          valign: "top",
        });
        slide.marketActivityThisWeek.forEach((ev, i) => {
          if (!ev.sourceUrl) return;
          s.addText(`${i + 1}. ${ev.competitorName} source`, {
            x: 0.55,
            y: 5.05 + i * 0.18,
            w: 4,
            fontSize: 8,
            color: LINK,
            hyperlink: { url: ev.sourceUrl },
          });
        });
      }
      continue;
    }

    const isPricing = slide.captureKind === "pricing";
    s.addText(slide.competitorName, { x: 0.55, y: 0.35, fontSize: 22, bold: true, color: CHARCOAL });
    s.addText(isPricing ? "Pricing" : "Homepage", {
      x: 0.55,
      y: 0.72,
      fontSize: 11,
      color: MUTED,
    });

    const statusColor =
      slide.status === "ok" ? MUTED : slide.status === "stale" ? WARNING : ERROR;
    const statusLine = slide.freshnessLabel ?? slide.status;
    s.addText(statusLine, { x: 0.55, y: 0.92, fontSize: 10, color: statusColor });

    const linkUrl =
      slide.presentationSourceUrl ??
      presentationSourceUrl(slide.requestedUrl, slide.sourceUrl);
    s.addText(linkUrl, {
      x: 0.55,
      y: 1.12,
      w: 4.8,
      fontSize: 9,
      color: LINK,
      hyperlink: { url: linkUrl },
    });

    const imgX = 0.55;
    const imgY = 1.42;
    const imgW = 5.4;
    const imgH = 3.55;
    if (slide.imagePath && fs.existsSync(slide.imagePath)) {
      const dims = readPngDimensions(slide.imagePath);
      if (dims) {
        const fit = containRect(imgW, imgH, dims.width, dims.height);
        s.addImage({
          path: slide.imagePath,
          x: imgX + fit.xOffset,
          y: imgY + fit.yOffset,
          w: fit.w,
          h: fit.h,
        });
      } else {
        s.addImage({ path: slide.imagePath, x: imgX, y: imgY, w: imgW, h: imgH });
      }
    } else {
      s.addText("Screenshot unavailable — not a verified capture", {
        x: imgX,
        y: imgY + 1.4,
        w: imgW,
        fontSize: 11,
        color: MUTED,
        align: "center",
      });
    }

    if (isPricing) {
      const planLines = slide.plans.map(formatPlanLine).join("\n");
      const cropNote = slide.fullCapturePath
        ? "\n\n(Slide image: top pricing-region crop; full page kept as evidence artifact.)"
        : "";
      const body =
        planLines.length > 0
          ? `${planLines}\n\nSource: ${linkUrl}${cropNote}`
          : "No verified plans extracted from this capture.";
      s.addText(body, {
        x: 6.15,
        y: 1.42,
        w: 3.5,
        fontSize: 11,
        h: 3.2,
        color: CHARCOAL,
        valign: "top",
      });
    }
  }

  const dir = path.dirname(outPath);
  fs.mkdirSync(dir, { recursive: true });
  await pptx.writeFile({ fileName: outPath });
}