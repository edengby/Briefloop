import { getDb } from "@/src/storage/db";

export function runTimeoutMs(): number {
  return Number(process.env.BRIEFLOOP_RUN_TIMEOUT_MS ?? 1_200_000);
}

export function collectPageTimeoutMs(): number {
  return Number(process.env.BRIEFLOOP_COLLECT_PAGE_TIMEOUT_MS ?? 120_000);
}

/** Fail when run progress (or queue time) has not advanced for this long. */
export function runStallTimeoutMs(): number {
  return Number(process.env.BRIEFLOOP_RUN_STALL_TIMEOUT_MS ?? 600_000);
}

export function runProgressStallMs(progressJson: string | null): number | null {
  if (!progressJson) return null;
  try {
    const parsed = JSON.parse(progressJson) as { progressUpdatedAt?: string };
    if (!parsed.progressUpdatedAt) return null;
    const t = Date.parse(parsed.progressUpdatedAt);
    return Number.isNaN(t) ? null : t;
  } catch {
    return null;
  }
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

export function isRunStalled(runId: string, now = Date.now()): boolean {
  const row = getDb()
    .prepare(`SELECT status, progress_json, started_at, queued_at FROM runs WHERE id = ?`)
    .get(runId) as
    | {
        status: string;
        progress_json: string | null;
        started_at: string | null;
        queued_at: string;
      }
    | undefined;
  if (!row || (row.status !== "running" && row.status !== "queued")) return false;
  const stallMs = runStallTimeoutMs();
  let last: number | null = null;
  if (row.status === "running") {
    last = runProgressStallMs(row.progress_json) ?? parseStartedAt(row.started_at);
  } else {
    last = parseStartedAt(row.queued_at);
  }
  if (last === null) return false;
  return now - last > stallMs;
}

function parseStartedAt(value: string | null): number | null {
  if (!value) return null;
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const t = Date.parse(normalized);
  return Number.isNaN(t) ? null : t;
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

export class RunStalledError extends Error {
  constructor() {
    super("run_stalled");
    this.name = "RunStalledError";
  }
}

export function assertRunActive(runId: string): void {
  if (isRunCancelled(runId)) throw new RunCancelledError();
  if (isRunTimedOut(runId)) throw new RunTimedOutError();
  if (isRunStalled(runId)) throw new RunStalledError();
}

/** Poll cancel / timeout / stall while awaiting work that does not check on its own (e.g. OpenAI). */
export async function runWithRunWatchdog<T>(
  work: () => Promise<T>,
  runId: string,
): Promise<T> {
  let poll: NodeJS.Timeout | undefined;
  const watcher = new Promise<never>((_, reject) => {
    poll = setInterval(() => {
      try {
        assertRunActive(runId);
      } catch (err) {
        reject(err);
      }
    }, 400);
  });
  try {
    return await Promise.race([work(), watcher]);
  } finally {
    if (poll) clearInterval(poll);
  }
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
        try {
          assertRunActive(runId);
        } catch (err) {
          reject(err);
        }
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