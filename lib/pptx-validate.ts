/** Count slide parts in a PPTX (OOXML zip) without external deps. */
export function countPptxSlides(buffer: Buffer): number {
  const latin = buffer.toString("latin1");
  const matches = latin.match(/ppt\/slides\/slide[0-9]+\.xml/g);
  if (!matches) return 0;
  return new Set(matches).size;
}

export function assertValidPptxBuffer(buffer: Buffer, expectedSlides = 7): void {
  if (buffer.length < 1024) {
    throw new Error(`PPTX too small (${buffer.length} bytes)`);
  }
  const sig = buffer.subarray(0, 2).toString("utf8");
  if (sig !== "PK") throw new Error("Not a ZIP/PPTX file (missing PK signature)");
  if (!buffer.includes(Buffer.from("[Content_Types].xml"))) {
    throw new Error("Missing [Content_Types].xml");
  }
  const slides = countPptxSlides(buffer);
  if (slides !== expectedSlides) {
    throw new Error(`Expected ${expectedSlides} slides, found ${slides}`);
  }
}