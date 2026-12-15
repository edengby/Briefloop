import { collectPage } from "../src/collectors/live-collector.ts";
import { extractPricingFromDom } from "../src/collectors/extract/dom-pricing.ts";
import fs from "node:fs";

const targets = [
  ["lovable", "lovable", "https://lovable.dev/pricing"],
  ["bolt", "bolt", "https://bolt.new/pricing"],
  ["replit", "replit", "https://replit.com/pricing"],
];

async function main() {
  const runId = "live-probe";
  for (const [id, hook, url] of targets) {
    try {
      const p = await collectPage(runId, id, "pricing", url);
      const html = fs.readFileSync(p.htmlPath, "utf8");
      const plans = extractPricingFromDom(html, hook);
      console.log(
        JSON.stringify({
          id,
          status: p.status,
          finalUrl: p.finalUrl,
          plans: plans.map((x) => ({
            planName: x.planName,
            planKey: x.planKey,
            price: x.price,
          })),
        }),
      );
    } catch (e) {
      console.log(JSON.stringify({ id, error: String(e) }));
    }
  }
}

await main();