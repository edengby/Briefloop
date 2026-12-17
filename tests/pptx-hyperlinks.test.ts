import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pptxHasHyperlinkTo } from "@/lib/pptx-hyperlinks";
import { writePptx } from "@/src/presentation/export-pptx";
import type { SlideModel } from "@/src/presentation/slide-model";

describe("PPTX pricing table hyperlinks", () => {
  it("embeds external hyperlinks on pricing evidence View cells", async () => {
    const prev = process.env.BRIEFLOOP_PUBLIC_APP_URL;
    process.env.BRIEFLOOP_PUBLIC_APP_URL = "https://briefloop.example";
    const model: SlideModel = {
      runId: "hyperlink-test",
      presentationId: "pres-hyperlink-test",
      title: "Hyperlink test",
      createdAt: "2026-12-17T12:00:00.000Z",
      evidenceMode: "controlled",
      slides: [
        {
          type: "summary",
          title: "Summary",
          generatedAt: "2026-12-17T12:00:00.000Z",
          comparisonPeriod: "Test",
          baselineRunId: null,
          baselineStatus: "first_run",
          findings: [],
          noVerifiedChanges: true,
        },
        {
          type: "competitor",
          competitorId: "bolt",
          competitorName: "Bolt",
          captureKind: "pricing",
          imagePath: "",
          captureId: "cap-bolt",
          capturedAt: "2026-12-17T12:00:00.000Z",
          sourceUrl: "https://bolt.new/pricing",
          requestedUrl: "https://bolt.new/pricing",
          presentationSourceUrl: "https://bolt.new/pricing",
          status: "ok",
          pricingVerified: true,
          plans: [
            {
              planKey: "pro",
              planName: "Pro",
              amountText: "$25",
              currency: "USD",
              interval: "monthly",
              evidenceSnippet: "Pro $25/month",
            },
          ],
          comparisonRows: [
            {
              planKey: "pro",
              planName: "Pro",
              currentPriceText: "$25/month",
              previousPriceText: null,
              changeLabel: "—",
              changeDirection: "missing_previous",
              currentCaptureId: "cap-bolt",
              currentObservedAt: "2026-12-17T12:00:00.000Z",
              currentSourceUrl: "https://bolt.new/pricing",
            },
          ],
        },
      ],
    };

    const out = path.join(os.tmpdir(), `briefloop-hyperlink-${Date.now()}.pptx`);
    try {
      await writePptx(model, out);
      const buf = fs.readFileSync(out);
      expect(pptxHasHyperlinkTo(buf, "https://briefloop.example/briefings/pres-hyperlink-test")).toBe(
        true,
      );
    } finally {
      if (prev === undefined) delete process.env.BRIEFLOOP_PUBLIC_APP_URL;
      else process.env.BRIEFLOOP_PUBLIC_APP_URL = prev;
      try {
        fs.unlinkSync(out);
      } catch {
        /* ignore */
      }
    }
  });
});