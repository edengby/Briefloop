import { describe, expect, it } from "vitest";
import { verifyMutationOrigin } from "@/src/lib/csrf";

describe("verifyMutationOrigin behind proxy", () => {
  it("accepts Origin when host matches x-forwarded-host", () => {
    const req = new Request("https://briefloop.example/api/runs/x/cancel", {
      method: "POST",
      headers: {
        origin: "https://briefloop.example",
        host: "internal:3000",
        "x-forwarded-host": "briefloop.example",
      },
    });
    expect(verifyMutationOrigin(req)).toBe(true);
  });
});