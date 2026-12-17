import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";
import { useTempDb } from "./helpers/temp-db";

describe("GET /api/health", () => {
  it("returns ok when database is reachable", async () => {
    const { cleanup } = useTempDb();
    process.env.BRIEFLOOP_RUNTIME_HEALTH = "0";
    const res = await GET();
    cleanup();
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      service: string;
      database: boolean;
      persistentStorage: boolean;
    };
    expect(body.ok).toBe(true);
    expect(body.service).toBe("briefloop");
    expect(body.database).toBe(true);
    expect(body.persistentStorage).toBe(true);
  });
});