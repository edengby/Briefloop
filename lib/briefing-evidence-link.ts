/** In-app deep link that opens the evidence drawer for a plan row citation. */
export function briefingEvidenceHash(
  captureId: string,
  planKey: string,
  focus: "current" | "previous" = "current",
): string {
  return `evidence=${encodeURIComponent(captureId)}:${encodeURIComponent(planKey)}:${focus}`;
}

export function parseBriefingEvidenceHash(hash: string): {
  captureId: string;
  planKey: string;
  focus: "current" | "previous";
} | null {
  const raw = hash.replace(/^#/, "").trim();
  if (!raw.startsWith("evidence=")) return null;
  const payload = decodeURIComponent(raw.slice("evidence=".length));
  const [captureId, planKey, focus] = payload.split(":");
  if (!captureId || !planKey) return null;
  return {
    captureId,
    planKey,
    focus: focus === "previous" ? "previous" : "current",
  };
}

export function publicBriefingEvidenceUrl(
  presentationId: string,
  captureId: string,
  planKey: string,
  focus: "current" | "previous" = "current",
): string {
  const base = (
    process.env.BRIEFLOOP_PUBLIC_APP_URL ??
    process.env.APP_URL ??
    ""
  ).replace(/\/$/, "");
  const path = `/briefings/${presentationId}#${briefingEvidenceHash(captureId, planKey, focus)}`;
  return base ? `${base}${path}` : path;
}