const base = process.env.APP_URL ?? "http://localhost:3005";

async function main() {
  const login = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "mondaybrief" }),
  });
  console.log("login", login.status, await login.text());
  const cookie = login.headers.getSetCookie?.() ?? [];
  const session = cookie.map((c) => c.split(";")[0]).join("; ");
  const t0 = Date.now();
  const gen = await fetch(`${base}/api/presentations`, {
    method: "POST",
    headers: { Cookie: session },
  });
  const genBody = await gen.json();
  console.log("generate", gen.status, genBody);
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const list = await fetch(`${base}/api/presentations`, { headers: { Cookie: session } });
    const data = (await list.json()) as {
      presentations: { runId: string; status: string; hasDeck: number; id: string }[];
    };
    const row = data.presentations.find((p) => p.runId === genBody.runId);
    console.log("poll", i, row?.status, row?.hasDeck);
    if (row && row.hasDeck) {
      console.log("done_sec", ((Date.now() - t0) / 1000).toFixed(1), "presentationId", row.id);
      const detail = await fetch(`${base}/api/presentations/${row.id}`, {
        headers: { Cookie: session },
      });
      const d = await detail.json();
      console.log("slides", d.model?.slides?.length, "title_urls", d.model?.slides?.map((s: { sourceUrl?: string }) => s.sourceUrl));
      const dl = await fetch(`${base}/api/presentations/${row.id}/download`, {
        headers: { Cookie: session },
      });
      console.log("pptx", dl.status, dl.headers.get("content-type"), "bytes", (await dl.arrayBuffer()).byteLength);
      return;
    }
  }
  throw new Error("timeout waiting for deck");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});