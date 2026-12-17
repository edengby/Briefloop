"use client";

import { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";

export type PresentationNavRow = {
  id: string;
  runId: string;
  status: string;
  hasDeck: number | boolean;
};

/** After the user starts generation, navigate to the new deck when it is ready. */
export function usePendingBriefingNavigation() {
  const router = useRouter();
  const pendingRunIdRef = useRef<string | null>(null);

  const markPendingNavigation = useCallback((runId: string) => {
    pendingRunIdRef.current = runId;
  }, []);

  const clearPendingNavigation = useCallback(() => {
    pendingRunIdRef.current = null;
  }, []);

  const tryNavigateToCompletedBriefing = useCallback(
    (presentations: PresentationNavRow[]) => {
      const runId = pendingRunIdRef.current;
      if (!runId) return;
      const row = presentations.find((p) => p.runId === runId);
      if (!row) return;
      if (
        row.hasDeck &&
        (row.status === "completed" || row.status === "partial")
      ) {
        pendingRunIdRef.current = null;
        router.push(`/briefings/${row.id}`);
        return;
      }
      if (row.status === "failed") {
        pendingRunIdRef.current = null;
      }
    },
    [router],
  );

  return {
    markPendingNavigation,
    clearPendingNavigation,
    tryNavigateToCompletedBriefing,
  };
}