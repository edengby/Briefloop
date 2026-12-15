import { describe, expect, it } from "vitest";
import {
  hostAllowedForNavigation,
  isPrivateIpv6,
  isPrivateIpLiteral,
  shouldAbortBrowserRequest,
  validateRedirectChain,
  validateUrl,
} from "@/src/core/url-safety";

describe("url-safety extended", () => {
  it("blocks IPv6 loopback and ULA", () => {
    expect(isPrivateIpv6("::1")).toBe(true);
    expect(isPrivateIpv6("fd12::1")).toBe(true);
    expect(isPrivateIpLiteral("::1")).toBe(true);
  });

  it("rejects DNS rebinding to private IP", async () => {
    await expect(
      validateUrl("https://public.example/pricing", {
        checkDns: true,
        resolve: async () => ["192.168.1.50"],
      }),
    ).rejects.toMatchObject({ reason: "dns_rebinding" });
  });

  it("rejects redirect chains that are too long", async () => {
    await expect(
      validateRedirectChain("https://lovable.dev/", "https://lovable.dev/pricing", 99, {
        checkDns: false,
      }),
    ).rejects.toMatchObject({ reason: "too_many_redirects" });
  });

  it("validates redirect chains within hop limit", async () => {
    const u = await validateRedirectChain(
      "https://lovable.dev/",
      "https://lovable.dev/pricing",
      2,
      { checkDns: false },
    );
    expect(u.pathname).toContain("pricing");
  });

  it("aborts browser requests outside allowlist", () => {
    const allow = new Set(["lovable.dev"]);
    expect(shouldAbortBrowserRequest("https://evil.example/x", allow).abort).toBe(true);
    expect(shouldAbortBrowserRequest("https://lovable.dev/x", allow).abort).toBe(false);
  });

  it("hostAllowedForNavigation is exact host match", () => {
    const allow = new Set(["bolt.new"]);
    expect(hostAllowedForNavigation(new URL("https://bolt.new/pricing"), allow)).toBe(true);
    expect(hostAllowedForNavigation(new URL("https://www.bolt.new/pricing"), allow)).toBe(false);
  });
});