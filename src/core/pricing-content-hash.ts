import { createHash } from "node:crypto";
import { visibleTextFromCapturedHtml } from "@/src/core/capture-content";

/** Hash meaningful pricing + promo-visible text for skip/extract decisions. */
export function pricingContentHash(html: string, renderedTextSample = ""): string {
  const visible = visibleTextFromCapturedHtml(html);
  const normalized = `${visible}\n${renderedTextSample}`.replace(/\s+/g, " ").trim().toLowerCase();
  return createHash("sha256").update(normalized).digest("hex");
}