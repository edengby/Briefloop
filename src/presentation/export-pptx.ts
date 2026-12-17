import fs from "node:fs";
import path from "node:path";
import pptxgen from "pptxgenjs";
import { comparisonRowCurrentEvidenceUrl } from "@/lib/comparison-evidence-url";
import { presentationSourceUrl } from "@/lib/source-url";
import { normalizePriceDisplayString } from "@/src/core/format-display-price";
import { getComparisonRowsForSlide } from "@/src/core/pricing-comparison";
import { containRect, readPngDimensions } from "@/src/presentation/png-dimensions";
import type { SlideModel } from "./slide-model";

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
      const summaryBodyY = slide.pricingComparisonSummary?.length ? 2.05 : 1.55;
      if (slide.pricingComparisonSummary && slide.pricingComparisonSummary.length > 0) {
        s.addText("Pricing vs history", {
          x: 0.55,
          y: 1.38,
          w: 8.8,
          fontSize: 9,
          bold: true,
          color: MUTED,
        });
        s.addText(slide.pricingComparisonSummary.join("\n"), {
          x: 0.55,
          y: 1.55,
          w: 8.8,
          h: 0.55,
          fontSize: 10,
          color: CHARCOAL,
          valign: "top",
        });
      }
      s.addText("Pricing changes", {
        x: 0.55,
        y: summaryBodyY,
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
        y: summaryBodyY + 0.23,
        w: 4.35,
        fontSize: 12,
        h: 2.35,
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
        y: summaryBodyY,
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
        y: summaryBodyY + 0.23,
        w: 4.35,
        fontSize: 11,
        h: 2.35,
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

    const slideBottom = 5.05;
    const imgX = 0.55;
    const imgW = isPricing ? 9.0 : 5.4;
    let imgY = 1.35;
    let imgH = isPricing ? 2.4 : 3.55;

    if (isPricing) {
      const rows = getComparisonRowsForSlide(slide);
      const tableX = 0.45;
      const tableW = 9.1;
      const tableY = 1.2;
      const rowH = 0.26;
      if (rows.length === 0) {
        s.addText("No verified plans extracted from this capture.", {
          x: tableX,
          y: tableY,
          w: tableW,
          fontSize: 10,
          color: MUTED,
        });
        imgY = tableY + 0.45;
      } else {
        const changeCell = (r: (typeof rows)[0]) => {
          const base = r.changeLabel;
          return r.changeAmountLabel ? `${base} (${r.changeAmountLabel})` : base;
        };
        type TableCell =
          | string
          | {
              text: string;
              options: {
                fontSize: number;
                color: string;
                hyperlink?: { url: string };
              };
            };
        const tableRow = (cells: TableCell[]) =>
          cells.map((cell) =>
            typeof cell === "string"
              ? { text: cell, options: { fontSize: 9, color: CHARCOAL } }
              : cell,
          );
        const maxTableH = 2.55;
        const maxBody = Math.max(1, Math.floor((maxTableH - 0.34) / rowH));
        const visible = rows.slice(0, maxBody);
        const tableRows = [
          tableRow(["Plan", "Current price", "Previous price", "Change", "Evidence"]),
          ...visible.map((r) => {
            const evidenceUrl = comparisonRowCurrentEvidenceUrl(
              r,
              slide.requestedUrl,
              model.presentationId,
            );
            return tableRow([
              r.planName,
              normalizePriceDisplayString(r.currentPriceText),
              r.previousPriceText
                ? normalizePriceDisplayString(r.previousPriceText)
                : "—",
              changeCell(r),
              {
                text: "View",
                options: {
                  fontSize: 9,
                  color: LINK,
                  hyperlink: { url: evidenceUrl },
                },
              },
            ]);
          }),
        ];
        const tableH = 0.34 + visible.length * rowH;
        s.addTable(tableRows, {
          x: tableX,
          y: tableY,
          w: tableW,
          h: tableH,
          colW: [1.35, 2.0, 2.0, 1.55, 0.9],
          fontSize: 9,
          color: CHARCOAL,
          border: { pt: 0.5, color: "DDDDDD" },
          autoPage: false,
          valign: "middle",
        });
        imgY = tableY + tableH + 0.12;
        if (visible.length < rows.length) {
          s.addText(`+${rows.length - visible.length} more plans — see briefloop`, {
            x: tableX,
            y: imgY - 0.1,
            w: tableW,
            fontSize: 7,
            color: MUTED,
          });
        }
        const notes = rows
          .map(
            (r) =>
              `${r.planName}: current ${r.currentObservedAt.slice(0, 16)}` +
              (r.previousObservedAt ? `; prior ${r.previousObservedAt.slice(0, 16)}` : "") +
              ` — ${linkUrl}`,
          )
          .join("\n");
        s.addNotes(`Pricing comparison evidence:\n${notes}`);
      }
      imgH = Math.max(1.5, slideBottom - imgY);
    }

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
        y: imgY + imgH / 2 - 0.2,
        w: imgW,
        fontSize: 11,
        color: MUTED,
        align: "center",
      });
    }
  }

  const dir = path.dirname(outPath);
  fs.mkdirSync(dir, { recursive: true });
  await pptx.writeFile({ fileName: outPath });
}