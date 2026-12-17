import zlib from "node:zlib";

function readZipEntries(buffer: Buffer): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  let offset = 0;
  while (offset + 30 < buffer.length) {
    const sig = buffer.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const compMethod = buffer.readUInt16LE(offset + 8);
    const compSize = buffer.readUInt32LE(offset + 18);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 30, offset + 30 + nameLen).toString("utf8");
    const dataStart = offset + 30 + nameLen + extraLen;
    const comp = buffer.subarray(dataStart, dataStart + compSize);
    let raw = comp;
    if (compMethod === 8) {
      raw = zlib.inflateRawSync(comp);
    }
    files.set(name.replace(/\\/g, "/"), raw);
    offset = dataStart + compSize;
  }
  return files;
}

export type PptxHyperlinkRef = {
  slideIndex: number;
  target: string;
};

/** Extract external hyperlink targets from slide XML (OOXML). */
export function extractPptxHyperlinks(buffer: Buffer): PptxHyperlinkRef[] {
  const entries = readZipEntries(buffer);
  const rels = new Map<string, Map<string, string>>();
  for (const [path, data] of entries) {
    if (!path.startsWith("ppt/slides/_rels/slide") || !path.endsWith(".rels")) continue;
    const xml = data.toString("utf8");
    const map = new Map<string, string>();
    for (const m of xml.matchAll(/<Relationship\b([^>]*)\/?>/gi)) {
      const attrs = m[1] ?? "";
      if (!/Type="[^"]*hyperlink"/i.test(attrs)) continue;
      const id = attrs.match(/\bId="([^"]+)"/i)?.[1];
      const target = attrs.match(/\bTarget="([^"]+)"/i)?.[1];
      if (!id || !target) continue;
      map.set(id, target.replace(/^\.\.\/\.\.\//, ""));
    }
    rels.set(path, map);
  }

  const out: PptxHyperlinkRef[] = [];
  const slidePaths = [...entries.keys()].filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p));
  slidePaths.sort();
  for (let i = 0; i < slidePaths.length; i += 1) {
    const slidePath = slidePaths[i]!;
    const slideXml = entries.get(slidePath)!.toString("utf8");
    const relPath = slidePath.replace("ppt/slides/", "ppt/slides/_rels/") + ".rels";
    const relMap = rels.get(relPath) ?? new Map();
    for (const m of slideXml.matchAll(/r:id="(rId\d+)"/g)) {
      const target = relMap.get(m[1]!);
      if (target && /^https?:\/\//i.test(target)) {
        out.push({ slideIndex: i + 1, target });
      }
    }
  }
  return out;
}

export function pptxHasHyperlinkTo(buffer: Buffer, urlPrefix: string): boolean {
  return extractPptxHyperlinks(buffer).some((h) => h.target.startsWith(urlPrefix));
}