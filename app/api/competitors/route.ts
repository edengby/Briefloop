import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isAuthenticated } from "@/src/lib/auth";
import { verifyMutationOrigin } from "@/src/lib/csrf";
import { validateUrl } from "@/src/core/url-safety";
import { getDb } from "@/src/storage/db";

const BodySchema = z.object({
  name: z.string().min(1).max(120),
  homepageUrl: z.string().url(),
  pricingUrl: z.string().url(),
});

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, name, homepage_url AS homepageUrl, pricing_url AS pricingUrl, active
       FROM competitors WHERE active = 1 ORDER BY name`,
    )
    .all();
  return NextResponse.json({ competitors: rows });
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyMutationOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = BodySchema.parse(await request.json());
  for (const u of [body.homepageUrl, body.pricingUrl]) {
    try {
      await validateUrl(u);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Invalid URL";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }
  const id = randomUUID().slice(0, 8);
  const db = getDb();
  db.prepare(
    `INSERT INTO competitors (id, name, homepage_url, pricing_url, active) VALUES (?, ?, ?, ?, 1)`,
  ).run(id, body.name, body.homepageUrl, body.pricingUrl);
  return NextResponse.json({ id }, { status: 201 });
}