"use client";

import { useEffect, useState } from "react";

/** Browser-local IANA zone for briefing history and capture labels (not workspace schedule TZ). */
export function useDisplayTimeZone(): string {
  const [zone, setZone] = useState("UTC");
  useEffect(() => {
    try {
      setZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch {
      setZone("UTC");
    }
  }, []);
  return zone;
}