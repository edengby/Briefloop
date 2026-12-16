#!/usr/bin/env tsx
/**
 * End-to-end via Docker web API: login → generate → poll until deck ready → assert 7 slides.
 */
import fs from "node:fs";
import path from "node:path";
import { assertValidPptxBuffer } from "../lib/pptx-validate";

const base =
  process.env.BRIEFLOOP_BASE_URL ??
  `http://127.0.0.1:${process.env.BRIEFLOOP_HOST_PORT ?? "3010"}`;

const password = process.env.BRIEFLOOP_DEMO_PASSWORD ?? "mondaybrief";
const timeoutMs = Number(process.env.BRIEFLOOP_RUN_TIMEOUT_MS ?? 600_000);

async function loginCookie(): Promise<string> {
  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!loginRes.ok) throw new Error(`login ${loginRes.status}`);
  const setCookie = loginRes.headers.get("set-cookie");
  if (!setCookie) throw new Error("no set-cookie");
  return setCookie.split(";")[0]!;
}

async function main(): Promise<void> {
  const t0 = Date.now();
  const cookie = await loginCookie();
  const headers = { Cookie: cookie };

  const gen = await fetch(`${base}/api/presentations`, {
    method: "POST",
    headers: { ...headers, Origin: base },
  });
  if (gen.status !== 202) throw new Error(`generate ${gen.status}`);
  const { runId } = (await gen.json()) as { runId: string };

  let presentationId: string | null = null;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const list = await fetch(`${base}/api/presentations`, { headers });
    const data = (await list.json()) as {
      presentations: { id: string; runId: string; status: string; hasDeck: number | boolean }[];
    };
    const row = data.presentations.find((p) => p.runId === runId);
    if (row?.hasDeck && (row.status === "completed" || row.status === "partial")) {
      presentationId = row.id;
      break;
    }
    if (row?.status === "failed") throw new Error("run failed");
    await new Promise((r) => setTimeout(r, 3000));
  }
  if (!presentationId) throw new Error("timeout waiting for deck");

  const detail = await fetch(`${base}/api/presentations/${presentationId}`, { headers });
  if (!detail.ok) throw new Error(`detail ${detail.status}`);
  const body = (await detail.json()) as {
    model: { slides: { type: string; competitorId?: string; captureKind?: string }[] };
  };
  const slides = body.model.slides;
  const competitorSlides = slides.filter((s) => s.type === "competitor");
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

  const report = {
    elapsedSeconds: elapsed,
    runId,
    presentationId,
    slideCount: slides.length,
    competitorSlideCount: competitorSlides.length,
    competitors: [...new Set(competitorSlides.map((s) => s.competitorId))],
  };

  console.log(JSON.stringify(report, null, 2));
  if (slides.length !== 7) throw new Error(`expected 7 slides, got ${slides.length}`);
  if (competitorSlides.length !== 6) throw new Error(`expected 6 competitor slides, got ${competitorSlides.length}`);
  const ids = new Set(competitorSlides.map((s) => s.competitorId));
  for (const id of ["lovable", "replit", "bolt"]) {
    if (!ids.has(id)) throw new Error(`missing competitor slides for ${id}`);
  }

  const dl = await fetch(`${base}/api/presentations/${presentationId}/download`, { headers });
  if (!dl.ok) throw new Error(`download ${dl.status}`);
  const pptxBuf = Buffer.from(await dl.arrayBuffer());
  assertValidPptxBuffer(pptxBuf, 7);
  const outPath =
    process.env.BRIEFLOOP_VERIFY_PPTX_OUT ??
    "docs/design/audit/after/live-seven-slide-download.pptx";
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, pptxBuf);
  console.log("Validated PPTX written to", outPath, `(${pptxBuf.length} bytes)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});