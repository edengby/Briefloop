import { describe, expect, it } from "vitest";
import { validateUrl } from "@/src/core/url-safety";

describe("competitor URL validation (AC08)", () => {
  it("rejects loopback pricing URLs used in E2E negative test", async () => {
    await expect(validateUrl("https://127.0.0.1/pricing", { checkDns: false })).rejects.toThrow();
  });
});