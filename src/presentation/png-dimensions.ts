import fs from "node:fs";

export function readPngDimensions(filePath: string): { width: number; height: number } | null {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 24 || buf.toString("ascii", 1, 4) !== "PNG") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** Fit image in a box preserving aspect ratio (inches, 16:9 deck units). */
export function containRect(
  maxW: number,
  maxH: number,
  naturalW: number,
  naturalH: number,
): { w: number; h: number; xOffset: number; yOffset: number } {
  const aspect = naturalW / naturalH;
  let w = maxW;
  let h = w / aspect;
  if (h > maxH) {
    h = maxH;
    w = h * aspect;
  }
  return {
    w,
    h,
    xOffset: (maxW - w) / 2,
    yOffset: (maxH - h) / 2,
  };
}