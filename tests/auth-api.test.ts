import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/presentations/route";
import * as auth from "@/src/lib/auth";

describe("POST /api/presentations auth", () => {
  it("returns 401 when unauthenticated", async () => {
    vi.spyOn(auth, "isAuthenticated").mockResolvedValue(false);
    const res = await POST();
    expect(res.status).toBe(401);
    vi.restoreAllMocks();
  });
});