import type { SlideDefinition } from "@/src/presentation/slide-model";

export function slideLabel(slide: SlideDefinition, index: number): string {
  if (slide.type === "summary") return `Slide ${index + 1}: Summary`;
  const kind = slide.captureKind === "home" ? "Home" : "Pricing";
  return `Slide ${index + 1}: ${slide.competitorName} ${kind}`;
}

export function slideShortLabel(slide: SlideDefinition): string {
  if (slide.type === "summary") return "Summary";
  return `${slide.competitorName} · ${slide.captureKind === "home" ? "Home" : "Pricing"}`;
}