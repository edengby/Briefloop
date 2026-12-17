const DENIED_RE =
  /access denied|you have been blocked|sorry,? you have been blocked|request blocked|403 forbidden|error 1020|http 403/i;

const CHALLENGE_RE =
  /verify you are human|just a moment|performing security verification|checking your browser|cf-browser-verification/i;

const UNTRUSTED_SNIPPET_RE =
  /cached text from a different page|text from an old snapshot|old snapshot|stale (?:copy|snapshot)|could not load the pricing page/i;

/** Reject pricing signal copy before parsing amounts (hostname alone is never sufficient). */
export function untrustedPricingSignalReason(text: string): string | null {
  const blob = text.replace(/\s+/g, " ").trim();
  if (!blob) return "Empty pricing signal text.";

  if (DENIED_RE.test(blob) || CHALLENGE_RE.test(blob)) {
    if (UNTRUSTED_SNIPPET_RE.test(blob) || DENIED_RE.test(blob)) {
      if (/cached text from a different page/i.test(blob)) {
        return "Rejected page contains a cached quote for a different document.";
      }
      if (/old snapshot|could not load the pricing page/i.test(blob)) {
        return "The only available price is from an old snapshot.";
      }
      return "Access denied. The cached text does not verify a price.";
    }
    return "Access denied. The cached text does not verify a price.";
  }

  if (UNTRUSTED_SNIPPET_RE.test(blob)) {
    if (/old snapshot|could not load/i.test(blob)) {
      return "The only available price is from an old snapshot.";
    }
    return "Rejected page contains a cached quote for a different document.";
  }

  return null;
}