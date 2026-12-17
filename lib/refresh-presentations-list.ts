import type { PresentationRow } from "@/components/BriefingSidebar";

export type PresentationsApiRow = PresentationRow & { progressJson?: string };

export function mapPresentationsResponse(
  rows: PresentationsApiRow[],
): PresentationRow[] {
  return rows.map((p) => ({
    ...p,
    progress: p.progressJson
      ? (JSON.parse(p.progressJson) as PresentationRow["progress"])
      : null,
  }));
}

/** On HTTP failure, keep prior rows and surface an error instead of replacing history. */
export function applyPresentationsFetchResult<T extends PresentationRow>(
  res: Response,
  data: { presentations: PresentationsApiRow[] } | null,
  prev: T[],
): { items: T[]; error: string | null } {
  if (!res.ok) {
    return {
      items: prev,
      error:
        res.status === 401
          ? "Session expired — sign in again to refresh briefing history"
          : "Could not refresh briefing history — showing last loaded list",
    };
  }
  const mapped = mapPresentationsResponse(data?.presentations ?? []) as T[];
  return { items: mapped, error: null };
}