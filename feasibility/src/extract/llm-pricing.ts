import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PATHS } from "../paths.js";
import type { PricingPlanRow } from "../schemas/pricing.js";
import { PricingPlanRowSchema } from "../schemas/pricing.js";
import { isoNow } from "../util/ids.js";
import { sanitizeUntrustedText } from "../util/sanitize.js";
import { extractPricingFromHtml } from "./dom-pricing.js";

export interface LlmRecording {
  model: string;
  latencyMs: number;
  promptChars: number;
  responseRaw: string;
  usage?: { input_tokens?: number; output_tokens?: number };
  costUsd: number | null;
  runId: string;
  recordedAt: string;
}

export class LlmUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmUnavailableError";
  }
}

const DEFAULT_MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

export async function extractPricingWithLlm(
  html: string,
  meta: {
    competitorId: string;
    sourceUrl: string;
    snapshotId: string;
    runId: string;
  },
  storedTextForValidation: string,
): Promise<{ rows: PricingPlanRow[]; recording: LlmRecording | null; skipped: boolean }> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return { rows: [], recording: null, skipped: true };
  }

  const text = sanitizeUntrustedText(
  cheerioText(html).slice(0, 12_000),
  );
  const started = Date.now();
  const system = `You extract pricing plan rows from marketing page text. Return ONLY a JSON array of objects with fields: planName, priceRawText, amount (number or null), currency, interval (monthly|annual|usage|unknown|contact_sales), supportingText (exact substring from input), usageLimits (optional). Do not invent prices. If unknown, use amount null.`;
  const user = `Competitor: ${meta.competitorId}\nURL: ${meta.sourceUrl}\n\nPAGE TEXT:\n${text}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: user + '\n\nRespond: {"plans":[...]}',
        },
      ],
    }),
  });

  const latencyMs = Date.now() - started;
  if (!res.ok) {
    throw new LlmUnavailableError(`OpenAI HTTP ${res.status}: ${await res.text()}`);
  }

  const body = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const content = body.choices?.[0]?.message?.content ?? "{}";
  const recording: LlmRecording = {
    model: DEFAULT_MODEL,
    latencyMs,
    promptChars: user.length,
    responseRaw: content,
    usage: {
      input_tokens: body.usage?.prompt_tokens,
      output_tokens: body.usage?.completion_tokens,
    },
    costUsd: estimateCost(body.usage?.prompt_tokens ?? 0, body.usage?.completion_tokens ?? 0),
    runId: meta.runId,
    recordedAt: isoNow(),
  };
  saveLlmRecording(meta.runId, meta.competitorId, recording);

  let parsed: { plans?: unknown[] };
  try {
    parsed = JSON.parse(content) as { plans?: unknown[] };
  } catch {
    return { rows: [], recording, skipped: false };
  }

  const rows: PricingPlanRow[] = [];
  for (const p of parsed.plans ?? []) {
    const plan = p as Record<string, unknown>;
    const supportingText = String(plan.supportingText ?? "");
    if (supportingText && !storedTextForValidation.includes(supportingText.slice(0, 40))) {
      continue;
    }
    const amount = plan.amount;
    const row: PricingPlanRow = {
      competitorId: meta.competitorId,
      planName: String(plan.planName ?? "Unknown plan"),
      price:
        plan.interval === "contact_sales" || amount === null
          ? { kind: "contact_sales", rawText: String(plan.priceRawText ?? supportingText) }
          : {
              kind: "known",
              amount: Number(amount),
              currency: String(plan.currency ?? "unknown"),
              interval:
                (plan.interval as "monthly" | "annual" | "usage" | "unknown") ?? "unknown",
              rawText: String(plan.priceRawText ?? supportingText),
            },
      usageLimits: plan.usageLimits ? String(plan.usageLimits) : undefined,
      sourceUrl: meta.sourceUrl,
      collectedAt: isoNow(),
      supportingText: supportingText || String(plan.priceRawText ?? ""),
      evidence: {
        sourceUrl: meta.sourceUrl,
        snapshotId: meta.snapshotId,
        collectedAt: isoNow(),
        exactText: (supportingText || String(plan.priceRawText ?? "")).slice(0, 500),
      },
      extractionMethod: "llm",
    };
    const check = PricingPlanRowSchema.safeParse(row);
    if (check.success) rows.push(check.data);
  }

  return { rows, recording, skipped: false };
}

function cheerioText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function estimateCost(input: number, output: number): number | null {
  if (!input && !output) return null;
  return (input * 0.15 + output * 0.6) / 1_000_000;
}

export function saveLlmRecording(runId: string, competitorId: string, rec: LlmRecording): void {
  const dir = join(PATHS.replay, runId, "llm");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${competitorId}.json`), JSON.stringify(rec, null, 2));
}

export async function hybridExtractPricing(
  html: string,
  meta: Parameters<typeof extractPricingFromHtml>[1] & { runId: string },
): Promise<{ dom: PricingPlanRow[]; llm: PricingPlanRow[]; hybrid: PricingPlanRow[]; llmSkipped: boolean }> {
  const storedText = cheerioText(html);
  const dom = extractPricingFromHtml(html, meta);
  const llmResult = await extractPricingWithLlm(html, meta, storedText);
  const hybrid = [...dom];
  if (llmResult.rows.length > dom.length) {
    for (const r of llmResult.rows) {
      if (!hybrid.some((d) => d.planName === r.planName)) {
        hybrid.push({ ...r, extractionMethod: "hybrid" });
      }
    }
  }
  return { dom, llm: llmResult.rows, hybrid, llmSkipped: llmResult.skipped };
}