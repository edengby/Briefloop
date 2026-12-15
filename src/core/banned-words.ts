export function containsBannedWord(text: string, banned: string[] | undefined): string | null {
  if (!banned?.length) return null;
  const lower = text.toLowerCase();
  for (const word of banned) {
    const w = word.toLowerCase().trim();
    if (w && lower.includes(w)) return word;
  }
  return null;
}

export function scrubBannedWords(text: string, banned: string[] | undefined): string {
  let out = text;
  if (!banned?.length) return out;
  for (const word of banned) {
    const re = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    out = out.replace(re, "");
  }
  return out.replace(/\s{2,}/g, " ").trim();
}