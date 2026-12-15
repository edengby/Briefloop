import { NextResponse } from "next/server";
import { z } from "zod";
import { isAuthenticated } from "@/src/lib/auth";
import { verifyMutationOrigin } from "@/src/lib/csrf";
import { validateUrl } from "@/src/core/url-safety";
import { getDb } from "@/src/storage/db";

const PatchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  homepageUrl: z.string().url().optional(),
  pricingUrl: z.string().url().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyMutationOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await context.params;
  const body = PatchSchema.parse(await request.json());
  for (const u of [body.homepageUrl, body.pricingUrl].filter(Boolean)) {
    try {
      await validateUrl(u!);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Invalid URL";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }
  const db = getDb();
  const cur = db.prepare(`SELECT * FROM competitors WHERE id = ? AND active = 1`).get(id);
  if (!cur) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const row = cur as Record<string, unknown>;
  db.prepare(
    `UPDATE competitors SET name = ?, homepage_url = ?, pricing_url = ?, source_revision = source_revision + 1
     WHERE id = ?`,
  ).run(
    body.name ?? row.name,
    body.homepageUrl ?? row.homepage_url,
    body.pricingUrl ?? row.pricing_url,
    id,
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyMutationOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await context.params;
  const db = getDb();
  db.prepare(`UPDATE competitors SET active = 0 WHERE id = ?`).run(id);
  return NextResponse.json({ ok: true });
}