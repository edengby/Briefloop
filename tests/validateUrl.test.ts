import { describe, expect, it, vi } from "vitest";
import {
  isPrivateIpLiteral,
  UrlValidationError,
  validateRedirectChain,
  validateUrl,
} from "@/src/core/url-safety";
import { shouldAbortBrowserRequest } from "@/src/core/url-safety";

describe("validateUrl", () => {
  it("allows public https URL without dns when checkDns false", async () => {
    const url = await validateUrl("https://lovable.dev/pricing", {
      checkDns: false,
    });
    expect(url.hostname).toBe("lovable.dev");
  });

  it("blocks http", async () => {
    await expect(validateUrl("http://example.com/", { checkDns: false })).rejects.toMatchObject({
      reason: "not_https",
    });
  });

  it("blocks localhost hostname", async () => {
    await expect(
      validateUrl("https://localhost/", { checkDns: false }),
    ).rejects.toMatchObject({ reason: "blocked_host" });
  });

  it("blocks private IP literals", async () => {
    expect(isPrivateIpLiteral("127.0.0.1")).toBe(true);
    await expect(
      validateUrl("https://127.0.0.1/", { checkDns: false }),
    ).rejects.toMatchObject({ reason: "blocked_ip" });
  });

  it("blocks DNS rebinding when resolver returns private IP", async () => {
    const resolve = vi.fn(async () => ["127.0.0.1"]);
    await expect(
      validateUrl("https://rebind.example/", { resolve, checkDns: true }),
    ).rejects.toMatchObject({ reason: "dns_rebinding" });
  });

  it("rejects redirect chain to internal target", async () => {
    await expect(
      validateRedirectChain(
        "https://lovable.dev/",
        "https://127.0.0.1/secret",
        1,
        { checkDns: false },
      ),
    ).rejects.toBeInstanceOf(UrlValidationError);
  });
});

describe("browser request guard", () => {
  it("aborts file and non-allowlisted hosts", () => {
    const allowed = new Set(["lovable.dev"]);
    expect(shouldAbortBrowserRequest("file:///etc/passwd", allowed).abort).toBe(
      true,
    );
    expect(
      shouldAbortBrowserRequest("https://evil.example/", allowed).abort,
    ).toBe(true);
    expect(
      shouldAbortBrowserRequest("https://lovable.dev/pricing", allowed).abort,
    ).toBe(false);
  });
});