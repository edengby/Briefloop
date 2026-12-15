#!/usr/bin/env tsx
import fs from "node:fs";
import { decide } from "@/src/core/decide";
import { loadCasesFile, sanitizeCasesForLog } from "@/src/core/schemas/parse-cases";
import { safeJsonForLog } from "@/src/lib/redact";

function parseArgs(argv: string[]): { input: string; output: string } | null {
  let input: string | undefined;
  let output: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--input") input = argv[++i];
    if (argv[i] === "--output") output = argv[++i];
  }
  if (!input || !output) return null;
  return { input, output };
}

const args = parseArgs(process.argv.slice(2));
if (!args) {
  console.error("Usage: npm run run -- --input cases.json --output result.json");
  process.exit(2);
}

const cases = loadCasesFile(args.input);
console.error("Loaded cases:", safeJsonForLog(sanitizeCasesForLog(cases)));

const output = decide(cases, { evidenceMode: "supplied" });

fs.writeFileSync(args.output, `${JSON.stringify(output, null, 2)}\n`, "utf8");
console.error(`Wrote ${args.output}`);