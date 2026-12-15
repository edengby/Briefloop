import { describe, expect, it } from "vitest";
import {
  isPrivateIpv4,
  isPrivateIpLiteral,
  shouldAbortBrowserRequest,
  UrlValidationError,
  validateRedirectChain,
  validateUrl,
} from "@/src/core/url-safety";

describe("url-safety — validateUrl and browser guard", () => {
  it("rejects non-HTTPS and credential URLs", async () => {
    await expect(validateUrl("http://lovable.dev/", { checkDns: false })).rejects.toMatchObject({
      reason: "not_https",
    });
    await expect(
      validateUrl("https://user:pass@lovable.dev/", { checkDns: false }),
    ).rejects.toMatchObject({ reason: "invalid_url" });
    await expect(validateUrl("not-a-url", { checkDns: false })).rejects.toMatchObject({
      reason: "invalid_url",
    });
  });

  it("allows public IP literals without DNS when checkDns is false", async () => {
    const url = await validateUrl("https://93.184.216.34/status", { checkDns: false });
    expect(url.hostname).toBe("93.184.216.34");
  });

  it("blocks private IP literals and public literals pass", async () => {
    await expect(validateUrl("https://127.0.0.1/", { checkDns: false })).rejects.toMatchObject({
      reason: "blocked_ip",
    });
    const ok = await validateUrl("https://93.184.216.34/", { checkDns: false });
    expect(ok.protocol).toBe("https:");
  });

  it("blocks localhost hostnames", async () => {
    await expect(validateUrl("https://localhost/", { checkDns: false })).rejects.toMatchObject({
      reason: "blocked_host",
    });
    await expect(
      validateUrl("https://app.localhost/", { checkDns: false }),
    ).rejects.toMatchObject({ reason: "blocked_host" });
  });

  it("accepts HTTPS URLs when DNS resolves to public addresses only", async () => {
    const url = await validateUrl("https://lovable.dev/pricing", {
      resolve: async () => ["93.184.216.34", "2606:2800:220:1:248:1893:25c8:1946"],
    });
    expect(url.hostname).toBe("lovable.dev");
  });

  it("surfaces DNS resolution failures", async () => {
    await expect(
      validateUrl("https://does-not-resolve.example", {
        resolve: async () => {
          throw new Error("nxdomain");
        },
      }),
    ).rejects.toMatchObject({ reason: "dns_resolution_failed" });
  });

  it("maps redirect validation errors to redirect_blocked", async () => {
    await expect(
      validateRedirectChain("https://127.0.0.1/", "https://lovable.dev/", 1, {
        checkDns: false,
      }),
    ).rejects.toMatchObject({ reason: "redirect_blocked" });
  });

  it("classifies IPv4 private ranges", () => {
    expect(isPrivateIpv4([10, 0, 0, 1])).toBe(true);
    expect(isPrivateIpv4([172, 16, 0, 1])).toBe(true);
    expect(isPrivateIpv4([192, 168, 0, 1])).toBe(true);
    expect(isPrivateIpv4([8, 8, 8, 8])).toBe(false);
    expect(isPrivateIpLiteral("10.0.0.1")).toBe(true);
  });

  it("aborts invalid, non-HTTP, HTTP, and blocked browser URLs", () => {
    const allow = new Set(["lovable.dev"]);
    expect(shouldAbortBrowserRequest("://bad", allow).abort).toBe(true);
    expect(shouldAbortBrowserRequest("ftp://lovable.dev/x", allow).abort).toBe(true);
    expect(shouldAbortBrowserRequest("http://lovable.dev/x", allow).abort).toBe(true);
    expect(shouldAbortBrowserRequest("https://127.0.0.1/x", allow).abort).toBe(true);
    expect(shouldAbortBrowserRequest("https://metadata.google.internal/", allow).abort).toBe(true);
    expect(shouldAbortBrowserRequest("https://lovable.dev/pricing", allow).abort).toBe(false);
  });
});

describe("url-safety error type", () => {
  it("exposes reason on UrlValidationError", () => {
    const err = new UrlValidationError("blocked_host", "x");
    expect(err.reason).toBe("blocked_host");
    expect(err.name).toBe("UrlValidationError");
  });
});