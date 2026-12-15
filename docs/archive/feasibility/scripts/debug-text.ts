import { readFileSync } from "node:fs";
import * as cheerio from "cheerio";
import { extractPricingFromHtml } from "../src/extract/dom-pricing.js";

const file = process.argv[2]!;
const html = readFileSync(file, "utf-8");
const $ = cheerio.load(html);
$("script, style").remove();
const t = $("body").text().replace(/\s+/g, " ");
console.log(t.slice(0, 2500));
console.log("---matches---", [...t.matchAll(/\$\d[\d,.]*/g)].map((x) => x[0]).slice(0, 25));
const rows = extractPricingFromHtml(html, {
  competitorId: "lovable",
  sourceUrl: "https://lovable.dev/pricing",
  snapshotId: "debug",
});
console.log("rows", JSON.stringify(rows, null, 2));