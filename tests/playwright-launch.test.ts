import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_COLLECT_USER_AGENT,
  collectBrowserContextOptions,
  collectBrowserLaunchOptions,
  playwrightHeaded,
  playwrightUserAgent,
} from "@/src/collectors/playwright-launch";

describe("playwright collect launch config", () => {
  const keys = [
    "BRIEFLOOP_PLAYWRIGHT_HEADED",
    "BRIEFLOOP_PLAYWRIGHT_USER_AGENT",
    "BRIEFLOOP_PLAYWRIGHT_CHANNEL",
  ] as const;
  const saved: Record<string, string | undefined> = {};

  afterEach(() => {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  function stash() {
    for (const k of keys) saved[k] = process.env[k];
  }

  it("defaults to headless with desktop user agent", () => {
    stash();
    delete process.env.BRIEFLOOP_PLAYWRIGHT_HEADED;
    delete process.env.BRIEFLOOP_PLAYWRIGHT_USER_AGENT;
    expect(playwrightHeaded()).toBe(false);
    expect(collectBrowserLaunchOptions().headless).toBe(true);
    expect(playwrightUserAgent()).toBe(DEFAULT_COLLECT_USER_AGENT);
    expect(collectBrowserContextOptions().userAgent).toContain("Chrome");
  });

  it("BRIEFLOOP_PLAYWRIGHT_HEADED=1 disables headless", () => {
    stash();
    process.env.BRIEFLOOP_PLAYWRIGHT_HEADED = "1";
    const linuxNoDisplay =
      process.platform === "linux" && !process.env.DISPLAY?.trim();
    expect(playwrightHeaded()).toBe(!linuxNoDisplay);
    expect(collectBrowserLaunchOptions().headless).toBe(linuxNoDisplay);
  });
});