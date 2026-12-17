import * as cheerio from "cheerio";

export type CaptureContentClass =
  | "competitor_content"
  | "security_challenge"
  | "access_denied"
  | "uncertain";

/** Strong challenge copy — must appear in visible user text, not scripts or comments. */
const CHALLENGE_VISIBLE_RE =
  /just a moment|performing security verification|verify you are human|checking your browser|attention required|enable javascript and cookies to continue|cf-browser-verification/i;

const DENIED_VISIBLE_RE =
  /access denied|you have been blocked|sorry,? you have been blocked|request blocked|403 forbidden|error 1020/i;

const PRICING_SIGNAL_RE =
  /(?:US\$|\$|€|£)\s*\d|\/month|\/mo\b|per seat|per paid seat|pricing|compare plans|choose your plan/i;

const PLAN_NAME_SIGNAL_RE = /\b(free|pro|business|enterprise|teams|core|starter|hobby)\b/i;

export function visibleTextFromCapturedHtml(html: string): string {
  const comment = html.match(/<!-- briefloop-rendered-text\r?\n([\s\S]*?)\r?\n-->/);
  if (comment?.[1]) return comment[1].replace(/\s+/g, " ").trim();
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();
  return $("body").text().replace(/\s+/g, " ").trim();
}

export function hasMeaningfulCompetitorPricingOrMarketing(visibleText: string): boolean {
  const t = visibleText.slice(0, 60_000);
  if (t.length < 60) return false;
  const hasMoney = PRICING_SIGNAL_RE.test(t);
  const hasPlan = PLAN_NAME_SIGNAL_RE.test(t);
  return hasMoney && (hasPlan || /pricing|plans/i.test(t));
}

export function classifyCapturedPageContent(
  renderedText: string,
  html: string,
  finalUrl: string,
): CaptureContentClass {
  const visible =
    renderedText.trim().length > 0
      ? renderedText.replace(/\s+/g, " ").trim()
      : visibleTextFromCapturedHtml(html);

  const visibleBlob = `${visible}\n${finalUrl}`.slice(0, 80_000);

  if (DENIED_VISIBLE_RE.test(visibleBlob)) return "access_denied";

  const challengePhrase = CHALLENGE_VISIBLE_RE.test(visibleBlob);

  if (hasMeaningfulCompetitorPricingOrMarketing(visible)) {
    return "competitor_content";
  }

  if (challengePhrase) return "security_challenge";

  const title = cheerio.load(html)("title").text().replace(/\s+/g, " ").trim();
  if (/just a moment|attention required|access denied/i.test(title)) {
    return "security_challenge";
  }

  if (visible.length < 40) return "uncertain";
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