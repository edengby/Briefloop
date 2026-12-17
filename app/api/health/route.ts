import { getDb } from "@/src/storage/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    getDb().prepare("SELECT 1 AS ok").get();
    return Response.json({
      ok: true,
      service: "web",
      ts: new Date().toISOString(),
    });
  } catch {
    return Response.json({ ok: false, service: "web" }, { status: 503 });
  }
}