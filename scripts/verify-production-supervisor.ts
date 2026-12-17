#!/usr/bin/env tsx
/**
 * Smoke test for production image: supervisord + /api/health runtime checks.
 */
const base =
  process.env.BRIEFLOOP_BASE_URL ??
  `http://127.0.0.1:${process.env.BRIEFLOOP_HOST_PORT ?? "3011"}`;

type HealthBody = {
  ok: boolean;
  database?: boolean;
  processes?: {
    worker?: { ok: boolean };
    scheduler?: { ok: boolean };
  };
};

async function sleep(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

async function main(): Promise<void> {
  const deadline = Date.now() + 180_000;
  let lastBody: HealthBody | null = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/api/health`);
      lastBody = (await res.json()) as HealthBody;
      if (
        res.ok &&
        lastBody.ok &&
        lastBody.database &&
        lastBody.processes?.worker?.ok &&
        lastBody.processes?.scheduler?.ok
      ) {
        console.log("production-supervisor verify ok:", { base, health: lastBody });
        return;
      }
    } catch {
      /* container still booting */
    }
    await sleep(3_000);
  }
  console.error("production-supervisor verify failed:", { base, lastBody });
  process.exit(1);
}

main();