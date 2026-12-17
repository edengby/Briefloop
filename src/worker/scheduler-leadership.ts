import { randomUUID } from "node:crypto";
import { getDb } from "@/src/storage/db";

let processHolder: string | null = null;

function getHolder(): string {
  const env = process.env.BRIEFLOOP_SCHEDULER_HOLDER_ID?.trim();
  if (env) return env;
  if (!processHolder) {
    processHolder = `scheduler-${process.pid}-${randomUUID().slice(0, 8)}`;
  }
  return processHolder;
}

const LEASE_SECONDS = Number(process.env.BRIEFLOOP_SCHEDULER_LEASE_SECONDS ?? 45);

function leaseUntilIso(from = new Date()): string {
  return new Date(from.getTime() + LEASE_SECONDS * 1000).toISOString();
}

/** Returns true when this process is the active scheduler leader (or renews an existing lease). */
export function renewSchedulerLeadership(now = new Date()): boolean {
  const db = getDb();
  const until = leaseUntilIso(now);
  const nowIso = now.toISOString();

  const claim = db.transaction(() => {
    const row = db
      .prepare(`SELECT holder_id, lease_until FROM scheduler_leadership WHERE id = 1`)
      .get() as { holder_id: string; lease_until: string } | undefined;

    if (!row) {
      db.prepare(
        `INSERT INTO scheduler_leadership (id, holder_id, lease_until) VALUES (1, ?, ?)`,
      ).run(getHolder(), until);
      return true;
    }

    const expired = row.lease_until <= nowIso;
    const holder = getHolder();
    if (row.holder_id === holder || expired) {
      const result = db
        .prepare(
          `UPDATE scheduler_leadership
           SET holder_id = ?, lease_until = ?
           WHERE id = 1 AND (holder_id = ? OR lease_until <= ?)`,
        )
        .run(holder, until, holder, nowIso);
      if (result.changes === 0) return false;
      const check = db
        .prepare(`SELECT holder_id FROM scheduler_leadership WHERE id = 1`)
        .get() as { holder_id: string };
      return check.holder_id === holder;
    }

    return false;
  });

  return claim();
}

export function schedulerHolderId(): string {
  return getHolder();
}