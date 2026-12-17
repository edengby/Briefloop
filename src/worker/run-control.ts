import { getDb } from "@/src/storage/db";

export function runTimeoutMs(): number {
  return Number(process.env.BRIEFLOOP_RUN_TIMEOUT_MS ?? 1_200_000);
}

export function collectPageTimeoutMs(): number {
  return Number(process.env.BRIEFLOOP_COLLECT_PAGE_TIMEOUT_MS ?? 120_000);
}

export function isRunCancelled(runId: string): boolean {
  const row = getDb()
    .prepare(`SELECT cancel_requested AS cancelRequested FROM runs WHERE id = ?`)
    .get(runId) as { cancelRequested: number } | undefined;
  return Boolean(row?.cancelRequested);
}

export function requestRunCancel(runId: string): void {
  getDb()
    .prepare(
      `UPDATE runs SET cancel_requested = 1, error_summary = COALESCE(error_summary, 'Cancelled by user.') WHERE id = ?`,
    )
    .run(runId);
}

export function runElapsedMs(runId: string): number | null {
  const row = getDb()
    .prepare(`SELECT started_at AS startedAt FROM runs WHERE id = ?`)
    .get(runId) as { startedAt: string | null } | undefined;
  if (!row?.startedAt) return null;
  const t = Date.parse(row.startedAt.includes("T") ? row.startedAt : `${row.startedAt.replace(" ", "T")}Z`);
  if (Number.isNaN(t)) return null;
  return Date.now() - t;
}

export function isRunTimedOut(runId: string): boolean {
  const elapsed = runElapsedMs(runId);
  if (elapsed === null) return false;
  return elapsed > runTimeoutMs();
}

export class RunCancelledError extends Error {
  constructor() {
    super("run_cancelled");
    this.name = "RunCancelledError";
  }
}

export class RunTimedOutError extends Error {
  constructor() {
    super("run_timed_out");
    this.name = "RunTimedOutError";
  }
}

export function assertRunActive(runId: string): void {
  if (isRunCancelled(runId)) throw new RunCancelledError();
  if (isRunTimedOut(runId)) throw new RunTimedOutError();
}

export async function collectPageWithTimeout<T>(
  collect: () => Promise<T>,
  opts?: { timeoutMs?: number; runId?: string },
): Promise<T> {
  const timeoutMs = opts?.timeoutMs ?? collectPageTimeoutMs();
  const runId = opts?.runId;
  let timer: NodeJS.Timeout | undefined;
  let cancelPoll: NodeJS.Timeout | undefined;
  const cancelWatcher =
    runId &&
    new Promise<never>((_, reject) => {
      cancelPoll = setInterval(() => {
        if (isRunCancelled(runId)) reject(new RunCancelledError());
      }, 400);
    });
  try {
    const racers: Promise<T>[] = [collect()];
    racers.push(
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("collect_page_timeout")), timeoutMs);
      }) as Promise<T>,
    );
    if (cancelWatcher) racers.push(cancelWatcher as Promise<T>);
    return await Promise.race(racers);
  } finally {
    if (timer) clearTimeout(timer);
    if (cancelPoll) clearInterval(cancelPoll);
  }
}