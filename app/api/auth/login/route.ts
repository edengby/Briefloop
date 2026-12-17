import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  SESSION_COOKIE,
  verifyWorkspacePassword,
} from "@/src/lib/auth";
import { checkRateLimit } from "@/src/lib/rate-limit";
import { BRIEFLOOP_CONFIG } from "@/src/config";

const BodySchema = z.object({
  password: z.string().min(1).max(256),
});

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const limit = checkRateLimit(
    `login:${ip}`,
    BRIEFLOOP_CONFIG.maxLoginAttemptsPerMinute,
    60_000,
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts" },
      { status: 429 },
    );
  }

  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  let ok = false;
  try {
    ok = await verifyWorkspacePassword(body.password);
  } catch {
    return NextResponse.json(
      { error: "Authentication not configured" },
      { status: 503 },
    );
  }

  if (!ok) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }

  const token = await createSessionToken();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}