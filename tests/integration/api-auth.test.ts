import { describe, expect, it } from "vitest";
import { verifyMutationOrigin } from "@/src/lib/csrf";

describe("CSRF origin policy", () => {
  it("allows matching origin", () => {
    const req = new Request("http://127.0.0.1:3010/api/presentations", {
      method: "POST",
      headers: { Origin: "http://127.0.0.1:3010", Host: "127.0.0.1:3010" },
    });
    expect(verifyMutationOrigin(req)).toBe(true);
  });

  it("rejects foreign origin", () => {
    const req = new Request("http://127.0.0.1:3010/api/presentations", {
      method: "POST",
      headers: { Origin: "http://evil.example", Host: "127.0.0.1:3010" },
    });
    expect(verifyMutationOrigin(req)).toBe(false);
  });
});