import {
  collectBrowserContextOptions,
  launchCollectBrowser,
} from "@/src/collectors/playwright-launch";

async function main() {
  const browser = await launchCollectBrowser();
  try {
    const context = await browser.newContext(collectBrowserContextOptions());
    const page = await context.newPage();
    const res = await page.goto("https://example.com/", {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    if (!res || res.status() >= 400) {
      throw new Error(`Unexpected status: ${res?.status()}`);
    }
    const title = await page.title();
    if (!title) throw new Error("Empty title");
    console.log("chromium-smoke ok:", title);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("chromium-smoke failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});