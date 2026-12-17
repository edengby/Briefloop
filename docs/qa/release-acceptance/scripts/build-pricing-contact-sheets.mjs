import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const runDir = process.argv[2];
if (!runDir) {
  console.error("usage: node build-pricing-contact-sheets.mjs <artifact-run-dir>");
  process.exit(1);
}
const outDir = path.join(path.dirname(runDir), "..", "contact-sheets");
fs.mkdirSync(outDir, { recursive: true });

async function sheet(competitor) {
  const full = path.join(runDir, `${competitor}-pricing-full.png`);
  const display = path.join(runDir, `${competitor}-pricing-display.png`);
  if (!fs.existsSync(full)) return null;
  const images = [full];
  if (fs.existsSync(display)) images.push(display);
  const meta = await Promise.all(
    images.map(async (p) => {
      const img = sharp(p);
      const { width, height } = await img.metadata();
      const buf = await img.resize({ width: 640 }).png().toBuffer();
      return { buf, width: 640, height: Math.round((height / width) * 640) };
    }),
  );
  const h = Math.max(...meta.map((m) => m.height)) + 40;
  const w = meta.reduce((s, m) => s + m.width + 20, 20);
  const composites = [];
  let x = 10;
  for (const m of meta) {
    composites.push({ input: m.buf, left: x, top: 20 });
    x += m.width + 20;
  }
  const label = Buffer.from(
    `<svg width="${w}" height="30"><text x="10" y="22" font-family="sans-serif" font-size="14">${competitor} pricing: full-page vs presentation crop</text></svg>`,
  );
  const out = path.join(outDir, `${competitor}-pricing-full-vs-display.png`);
  await sharp({
    create: { width: w, height: h, channels: 3, background: "#f5f2ed" },
  })
    .composite([...composites])
    .png()
    .toFile(out);
  return out;
}

const done = [];
for (const c of ["lovable", "replit", "bolt"]) {
  const p = await sheet(c);
  if (p) done.push(p);
}
console.log(JSON.stringify({ contactSheets: done }, null, 2));