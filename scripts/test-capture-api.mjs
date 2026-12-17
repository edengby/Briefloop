const base = process.env.BRIEFLOOP_BASE_URL ?? "http://127.0.0.1:3010";
const password = process.env.BRIEFLOOP_DEMO_PASSWORD ?? "mondaybrief";
const presentationId = process.argv[2];
const kind = process.argv[3] ?? "pricing";
const competitor = process.argv[4] ?? "bolt";

const loginRes = await fetch(`${base}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ password }),
});
const cookie = loginRes.headers.get("set-cookie")?.split(";")[0];
if (!cookie) throw new Error("no cookie");

const capRes = await fetch(
  `${base}/api/presentations/${presentationId}/capture?kind=${kind}&competitor=${competitor}`,
  { headers: { Cookie: cookie } },
);
const buf = await capRes.arrayBuffer();
console.log({ status: capRes.status, type: capRes.headers.get("content-type"), bytes: buf.byteLength });