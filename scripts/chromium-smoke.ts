import { chromium } from "playwright";

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  try {
    const page = await browser.newPage();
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