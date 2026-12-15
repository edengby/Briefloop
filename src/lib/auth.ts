import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import {
  createSessionToken,
  SESSION_COOKIE,
  verifySessionToken,
} from "./session";

export function getPasswordHashFromEnv(): string {
  const file = process.env.WORKSPACE_PASSWORD_HASH_FILE;
  if (file) {
    const resolved = path.isAbsolute(file) ? file : path.join(process.cwd(), file);
    return fs.readFileSync(resolved, "utf8").trim();
  }
  const hash = process.env.WORKSPACE_PASSWORD_HASH;
  if (!hash) {
    throw new Error("WORKSPACE_PASSWORD_HASH or WORKSPACE_PASSWORD_HASH_FILE is not configured");
  }
  return hash.trim();
}

export async function verifyWorkspacePassword(plain: string): Promise<boolean> {
  const hash = getPasswordHashFromEnv();
  return bcrypt.compare(plain, hash);
}

export { createSessionToken, SESSION_COOKIE, verifySessionToken };

export async function getSessionFromCookies(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? null;
}

export async function isAuthenticated(): Promise<boolean> {
  const token = await getSessionFromCookies();
  if (!token) return false;
  return verifySessionToken(token);
}