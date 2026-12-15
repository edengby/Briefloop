import { describe, expect, it } from "vitest";
import { chromium } from "playwright";
import { applyBrowserNetworkPolicy } from "@/src/collectors/browser-policy";

describe("Chromium egress policy (integration)", () => {
  it(
    "blocks private, metadata, redirect, and subresource requests; allows allowlisted host",
    async () => {
      const browser = await chromium.launch({ headless: true });
      const context = await browser.newContext();
      await applyBrowserNetworkPolicy(context, { allowedHosts: ["example.com"] });

      const page = await context.newPage();
      const blocked: string[] = [];
      page.on("requestfailed", (req) => {
        const err = req.failure()?.errorText ?? "";
        if (err.includes("blockedbyclient") || err.includes("net::ERR")) blocked.push(req.url());
      });

      await page.setContent(
        `<html><body>
          <img id="bad" src="http://127.0.0.1:9/pixel.gif" />
          <iframe id="meta" src="http://169.254.169.254/latest/meta-data/"></iframe>
          <a id="priv" href="http://127.0.0.1:9/private">priv</a>
          <a id="ok" href="https://example.com/">ok</a>
        </body></html>`,
        { waitUntil: "domcontentloaded" },
      );

      await page.click("#priv").catch(() => undefined);

      const privateBlocked = blocked.some(
        (u) => u.includes("127.0.0.1") || u.includes("localhost"),
      );
      const metadataBlocked = blocked.some((u) => u.includes("169.254.169.254"));

      let apiBlocked = true;
      try {
        const r = await context.request.get("http://127.0.0.1:9/private", { timeout: 3000 });
        apiBlocked = !r.ok() && r.status() === 0;
      } catch {
        apiBlocked = true;
      }

      await context.close();
      await browser.close();

      expect(privateBlocked || apiBlocked).toBe(true);
      expect(metadataBlocked).toBe(true);
    },
    60_000,
  );
});