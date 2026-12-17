import dns from "node:dns/promises";
import { isIP } from "node:net";

export type UrlRejectReason =
  | "not_https"
  | "invalid_url"
  | "blocked_host"
  | "blocked_ip"
  | "dns_resolution_failed"
  | "dns_rebinding"
  | "too_many_redirects"
  | "redirect_blocked";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata.goog",
]);

const METADATA_SUFFIXES = [".internal", ".local", ".localhost"];

export function isPrivateIpv4(octets: number[]): boolean {
  const [a, b] = octets;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

export function isPrivateIpv6(addr: string): boolean {
  const normalized = addr.toLowerCase();
  if (normalized === "::1" || normalized === "::") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // ULA
  if (normalized.startsWith("fe80:")) return true; // link-local
  return false;
}

export function isPrivateIpLiteral(host: string): boolean {
  const kind = isIP(host);
  if (kind === 4) {
    return isPrivateIpv4(host.split(".").map((x) => Number(x)));
  }
  if (kind === 6) {
    return isPrivateIpv6(host);
  }
  return false;
}

export function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  if (BLOCKED_HOSTNAMES.has(h)) return true;
  if (h.endsWith(".localhost")) return true;
  for (const suffix of METADATA_SUFFIXES) {
    if (h.endsWith(suffix)) return true;
  }
  return false;
}

export type DnsResolver = (hostname: string) => Promise<string[]>;

const defaultResolver: DnsResolver = async (hostname) => {
  const [v4, v6] = await Promise.allSettled([
    dns.resolve4(hostname),
    dns.resolve6(hostname),
  ]);
  const out: string[] = [];
  if (v4.status === "fulfilled") out.push(...v4.value);
  if (v6.status === "fulfilled") out.push(...v6.value);
  if (out.length === 0) {
    throw new Error("no addresses");
  }
  return out;
};

export type ValidateUrlOptions = {
  resolve?: DnsResolver;
  /** When true, resolve hostname and reject if any answer is private (DNS rebinding defense). */
  checkDns?: boolean;
};

export class UrlValidationError extends Error {
  constructor(
    public readonly reason: UrlRejectReason,
    message: string,
  ) {
    super(message);
    this.name = "UrlValidationError";
  }
}

export async function validateUrl(
  raw: string,
  opts: ValidateUrlOptions = {},
): Promise<URL> {
  const resolve = opts.resolve ?? defaultResolver;
  const checkDns = opts.checkDns ?? true;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UrlValidationError("invalid_url", "Invalid URL");
  }

  if (url.protocol !== "https:") {
    throw new UrlValidationError("not_https", "Only HTTPS URLs are allowed");
  }

  if (url.username || url.password) {
    throw new UrlValidationError("invalid_url", "Credentials in URL are not allowed");
  }

  const host = url.hostname;

  if (isIP(host)) {
    if (isPrivateIpLiteral(host)) {
      throw new UrlValidationError("blocked_ip", "Private or loopback IP literals are blocked");
    }
    return url;
  }

  if (isBlockedHostname(host)) {
    throw new UrlValidationError("blocked_host", `Blocked hostname: ${host}`);
  }

  if (checkDns) {
    try {
      const addresses = await resolve(host);
      for (const addr of addresses) {
        if (isPrivateIpLiteral(addr)) {
          throw new UrlValidationError(
            "dns_rebinding",
            `Hostname ${host} resolves to non-public address ${addr}`,
          );
        }
      }
    } catch (e) {
      if (e instanceof UrlValidationError) throw e;
      throw new UrlValidationError("dns_resolution_failed", `DNS resolution failed for ${host}`);
    }
  }

  return url;
}

export const MAX_REDIRECT_HOPS = 8;

export async function validateRedirectChain(
  initialUrl: string,
  finalUrl: string,
  hopCount: number,
  opts: ValidateUrlOptions = {},
): Promise<URL> {
  if (hopCount > MAX_REDIRECT_HOPS) {
    throw new UrlValidationError("too_many_redirects", "Redirect chain too long");
  }
  try {
    await validateUrl(initialUrl, opts);
    return await validateUrl(finalUrl, opts);
  } catch (e) {
    if (e instanceof UrlValidationError) {
      throw new UrlValidationError("redirect_blocked", e.message);
    }
    throw new UrlValidationError("redirect_blocked", "Redirect validation failed");
  }
}

/** Same registrable host or a subdomain (e.g. cdn.replit.com when collecting replit.com). */
export function hostAllowedForNavigation(url: URL, allowedHosts: Set<string>): boolean {
  const h = url.hostname.toLowerCase();
  if (allowedHosts.has(h)) return true;
  for (const allowed of allowedHosts) {
    const base = allowed.toLowerCase();
    if (h.length > base.length + 1 && h.endsWith(`.${base}`)) return true;
  }
  return false;
}

/** Playwright request guard — abort non-HTTPS and hosts outside allowlist. */
export function shouldAbortBrowserRequest(
  requestUrl: string,
  allowedHosts: Set<string>,
): { abort: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(requestUrl);
  } catch {
    return { abort: true, reason: "invalid_url" };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { abort: true, reason: "scheme" };
  }
  if (parsed.protocol === "http:") {
    return { abort: true, reason: "not_https" };
  }
  if (isIP(parsed.hostname) || isBlockedHostname(parsed.hostname)) {
    return { abort: true, reason: "blocked_host" };
  }
  if (!hostAllowedForNavigation(parsed, allowedHosts)) {
    return { abort: true, reason: "not_allowlisted" };
  }
  return { abort: false };
}