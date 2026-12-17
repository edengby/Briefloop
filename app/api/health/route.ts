import { evaluateRuntimeHealth, runtimeHealthRequired } from "@/src/runtime/runtime-health";

export const dynamic = "force-dynamic";

export async function GET() {
  const report = evaluateRuntimeHealth();
  const status = report.ok ? 200 : 503;
  return Response.json(
    {
      ok: report.ok,
      service: "briefloop",
      database: report.database,
      persistentStorage: report.persistentStorage,
      processes: report.processes,
      runtimeHealthRequired: runtimeHealthRequired(),
      ts: new Date().toISOString(),
    },
    { status },
  );
}