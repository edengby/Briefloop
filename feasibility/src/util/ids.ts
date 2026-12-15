import { randomUUID } from "node:crypto";

export function newRunId(): string {
  const d = new Date();
  const stamp = d.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `run-${stamp}-${randomUUID().slice(0, 8)}`;
}

export function newSnapshotId(competitorId: string, pageKind: string): string {
  return `${competitorId}-${pageKind}-${Date.now()}`;
}

export function isoNow(): string {
  return new Date().toISOString();
}