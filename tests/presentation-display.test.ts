import { describe, expect, it } from "vitest";
import {
  briefingPptxDownloadFilename,
  captureUnavailableLabel,
  generationStepLabel,
  historyEntryPrimary,
  historyEntrySecondary,
  presentationListTitle,
} from "@/lib/presentation-display";

describe("presentationListTitle", () => {
  it("labels in-flight and failed runs without decks", () => {
    expect(
      presentationListTitle({ title: "x", hasDeck: false, status: "running" }),
    ).toBe("Generating briefing…");
    expect(presentationListTitle({ title: "x", hasDeck: false, status: "failed" })).toBe(
      "Briefing failed",
    );
    expect(presentationListTitle({ title: "Weekly", hasDeck: true, status: "completed" })).toBe(
      "Weekly",
    );
  });
});

describe("historyEntryPrimary", () => {
  it("maps trigger kinds to sidebar labels", () => {
    expect(historyEntryPrimary("scheduled")).toBe("Weekly briefing");
    expect(historyEntryPrimary("manual")).toBe("Manual briefing");
  });
});

describe("historyEntrySecondary", () => {
  it("formats date and time in the configured timezone", () => {
    const line = historyEntrySecondary("2026-12-21T05:00:00.000Z", "Asia/Jerusalem");
    expect(line).toMatch(/Dec/);
    expect(line).toContain("·");
  });
});

describe("generationStepLabel", () => {
  it("distinguishes verified from collected", () => {
    expect(generationStepLabel("verified")).toBe("Verified");
    expect(generationStepLabel("collected")).toBe("Collected");
    expect(generationStepLabel("extracting")).toBe("Verifying");
  });
});

describe("captureUnavailableLabel", () => {
  it("prefers freshness label when present", () => {
    expect(captureUnavailableLabel("ok", "Stale fallback")).toBe("Stale fallback");
  });
});

describe("briefingPptxDownloadFilename", () => {
  it("includes UTC generation stamp in the filename", () => {
    expect(briefingPptxDownloadFilename("Weekly briefing", "2026-12-17 10:32:50")).toBe(
      "Briefloop_Weekly_briefing_2026-12-17_103250.pptx",
    );
  });
});