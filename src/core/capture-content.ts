export type CaptureContentClass =
  | "competitor_content"
  | "security_challenge"
  | "access_denied"
  | "uncertain";

const CHALLENGE_RE =
  /just a moment|performing security verification|attention required|verify you are human|checking your browser|cloudflare|cf-browser-verification|enable javascript and cookies/i;
const DENIED_RE =
  /access denied|you have been blocked|sorry,? you have been blocked|request blocked|403 forbidden|error 1020/i;

export function classifyCapturedPageContent(
  renderedText: string,
  html: string,
  finalUrl: string,
): CaptureContentClass {
  const blob = `${renderedText}\n${html}\n${finalUrl}`.slice(0, 80_000);
  if (DENIED_RE.test(blob)) return "access_denied";
  if (CHALLENGE_RE.test(blob)) return "security_challenge";
  if (renderedText.trim().length < 40) return "uncertain";
  return "competitor_content";
}

export function captureFreshnessLabelForContent(
  contentClass: CaptureContentClass,
  captureKind: "home" | "pricing",
): string {
  switch (contentClass) {
    case "security_challenge":
      return "Security challenge page — screenshot saved, competitor content not verified";
    case "access_denied":
      return "Access denied / blocked — screenshot saved, competitor content not verified";
    case "uncertain":
      return captureKind === "pricing"
        ? "Page captured; competitor pricing content could not be confirmed"
        : "Page captured; competitor homepage content could not be confirmed";
    default:
      return "Current capture";
  }
}

export function isVerifiedCompetitorContent(contentClass: CaptureContentClass): boolean {
  return contentClass === "competitor_content";
}