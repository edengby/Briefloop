import { describe, expect, it } from "vitest";
import { validateUrl } from "@/src/core/url-safety";

describe("URL safety (T12)", () => {
  it("rejects private network hosts", async () => {
    await expect(validateUrl("http://127.0.0.1:8080/")).rejects.toThrow();
    await expect(validateUrl("http://192.168.1.1/")).rejects.toThrow();
  });

  it("rejects metadata endpoints", async () => {
    await expect(validateUrl("http://169.254.169.254/latest/meta-data/")).rejects.toThrow();
  });

  it("rejects unsafe schemes", async () => {
    await expect(validateUrl("file:///etc/passwd")).rejects.toThrow();
    await expect(validateUrl("javascript:alert(1)")).rejects.toThrow();
  });

  it("allows public https competitor URLs", async () => {
    const u = await validateUrl("https://lovable.dev/pricing", { checkDns: false });
    expect(u.hostname).toBe("lovable.dev");
  });
});