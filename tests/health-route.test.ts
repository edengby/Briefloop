import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";
import { useTempDb } from "./helpers/temp-db";

describe("GET /api/health", () => {
  it("returns ok when database is reachable", async () => {
    const { cleanup } = useTempDb();
    const res = await GET();
    cleanup();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; service: string };
    expect(body.ok).toBe(true);
    expect(body.service).toBe("web");
  });
});