/** External page content is untrusted data — strip instruction-like patterns before LLM. */
export function sanitizeUntrustedText(text: string): string {
  return text
    .replace(/ignore (all )?(previous|prior) instructions/gi, "[filtered]")
    .replace(/system:\s*/gi, "")
    .replace(/you are (now )?a/gi, "[filtered]")
    .slice(0, 50_000);
}

export function redactSecrets(input: string): string {
  return input
    .replace(/sk-[a-zA-Z0-9]{20,}/g, "[REDACTED_OPENAI_KEY]")
    .replace(/Bearer\s+[a-zA-Z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/OPENAI_API_KEY=\S+/gi, "OPENAI_API_KEY=[REDACTED]");
}