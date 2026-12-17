#!/usr/bin/env tsx
/**
 * Integration check against docker-compose web on localhost:3005 (default mapping).
 */
const base =
  process.env.BRIEFLOOP_BASE_URL ??
  `http://127.0.0.1:${process.env.BRIEFLOOP_HOST_PORT ?? "3010"}`;
const password = process.env.BRIEFLOOP_DEMO_PASSWORD ?? "mondaybrief";

async function main(): Promise<void> {
  const loginPage = await fetch(`${base}/login`);
  if (!loginPage.ok) throw new Error(`GET /login failed: ${loginPage.status}`);

  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base },
    body: JSON.stringify({ password }),
    redirect: "manual",
  });
  if (!loginRes.ok) {
    const body = await loginRes.text();
    throw new Error(`POST /api/auth/login failed: ${loginRes.status} ${body}`);
  }
  const setCookie = loginRes.headers.get("set-cookie");
  if (!setCookie?.includes("mb_session")) {
    throw new Error("Login response missing session cookie");
  }
  const cookie = setCookie.split(";")[0]!;

  const healthRes = await fetch(`${base}/api/health`);
  if (!healthRes.ok) {
    throw new Error(`GET /api/health failed: ${healthRes.status}`);
  }
  const health = (await healthRes.json()) as {
    ok: boolean;
    database?: boolean;
    processes?: { worker?: { ok: boolean }; scheduler?: { ok: boolean } };
  };
  if (!health.ok || !health.database) {
    throw new Error(`Health not ready: ${JSON.stringify(health)}`);
  }
  if (health.processes && (!health.processes.worker?.ok || !health.processes.scheduler?.ok)) {
    throw new Error(`Worker/scheduler heartbeats missing: ${JSON.stringify(health.processes)}`);
  }

  const listRes = await fetch(`${base}/api/presentations`, {
    headers: { Cookie: cookie },
  });
  if (!listRes.ok) throw new Error(`GET /api/presentations failed: ${listRes.status}`);

  console.log("docker-compose verify ok:", { base, presentations: (await listRes.json()).presentations?.length ?? 0 });
}

main().catch((err) => {
  console.error("docker-compose verify failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});