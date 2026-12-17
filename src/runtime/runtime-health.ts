import { evaluatePersistentStorage } from "@/src/runtime/persistent-storage";
import { getDb } from "@/src/storage/db";
import type { RuntimeProcessName } from "@/src/runtime/process-heartbeat";

const DEFAULT_MAX_AGE_MS = Number(process.env.BRIEFLOOP_HEARTBEAT_MAX_AGE_MS ?? 120_000);

export type ProcessHealth = {
  ok: boolean;
  lastSeen: string | null;
  ageMs: number | null;
};

export type RuntimeHealthReport = {
  ok: boolean;
  database: boolean;
  persistentStorage: boolean;
  processes: Record<RuntimeProcessName, ProcessHealth>;
};

function readHeartbeat(name: RuntimeProcessName, now = Date.now()): ProcessHealth {
  const row = getDb()
    .prepare(`SELECT last_seen FROM process_heartbeats WHERE name = ?`)
    .get(name) as { last_seen: string } | undefined;
  if (!row?.last_seen) {
    return { ok: false, lastSeen: null, ageMs: null };
  }
  const ts = Date.parse(row.last_seen);
  if (Number.isNaN(ts)) {
    return { ok: false, lastSeen: row.last_seen, ageMs: null };
  }
  const ageMs = now - ts;
  return {
    ok: ageMs <= DEFAULT_MAX_AGE_MS,
    lastSeen: row.last_seen,
    ageMs,
  };
}

export function runtimeHealthRequired(): boolean {
  if (process.env.BRIEFLOOP_RUNTIME_HEALTH === "0") return false;
  if (process.env.BRIEFLOOP_RUNTIME_HEALTH === "1") return true;
  return process.env.NODE_ENV === "production";
}

export function evaluateRuntimeHealth(now = Date.now()): RuntimeHealthReport {
  let database = false;
  try {
    getDb().prepare("SELECT 1").get();
    database = true;
  } catch {
    database = false;
  }

  const processes: Record<RuntimeProcessName, ProcessHealth> = {
    worker: readHeartbeat("worker", now),
    scheduler: readHeartbeat("scheduler", now),
  };

  const requireRuntime = runtimeHealthRequired();
  const processesOk = requireRuntime
    ? processes.worker.ok && processes.scheduler.ok
    : true;

  const persistentStorage = evaluatePersistentStorage().ok;

  return {
    ok: database && processesOk && persistentStorage,
    database,
    persistentStorage,
    processes,
  };
}