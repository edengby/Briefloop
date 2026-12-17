#!/usr/bin/env tsx
/**
 * Verify OPENAI_MODEL resolves on the account (does not print secrets).
 */
import fs from "node:fs";
import path from "node:path";
import OpenAI from "openai";

function loadEnvFile(): void {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([^#=]+)=(.*)$/);
    if (m) process.env[m[1]!.trim()] = m[2]!.trim();
  }
}

async function main(): Promise<void> {
  loadEnvFile();
  const key = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL ?? "gpt-6-luna";
  if (!key?.trim()) {
    console.error("OPENAI_API_KEY missing");
    process.exit(1);
  }
  const client = new OpenAI({ apiKey: key, timeout: 30_000 });
  try {
    await client.chat.completions.create({
      model,
      messages: [{ role: "user", content: "Reply with exactly OK" }],
      max_completion_tokens: 5,
    });
    console.log(JSON.stringify({ ok: true, model }));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.log(JSON.stringify({ ok: false, model, error: msg }));
    process.exit(2);
  }
}

main();