#!/usr/bin/env tsx
import fs from "node:fs";
import { decide } from "@/src/core/decide";
import { loadCasesFile, sanitizeCasesForLog } from "@/src/core/schemas/parse-cases";
import { safeJsonForLog } from "@/src/lib/redact";
import { ZodError } from "zod";

function parseArgs(argv: string[]): { input: string; output: string } | null {
  let input: string | undefined;
  let output: string | undefined;
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "--input") input = argv[++i];
    else if (arg === "--output") output = argv[++i];
    else if (!arg.startsWith("-")) positional.push(arg);
  }
  if (!input && positional.length >= 1) input = positional[0];
  if (!output && positional.length >= 2) output = positional[1];
  if (!input || !output) return null;
  return { input, output };
}

function cliError(message: string, code = 2): never {
  console.error(message);
  process.exit(code);
}

const args = parseArgs(process.argv.slice(2));
if (!args) {
  cliError(
    "Usage: npm run run -- --input cases.json --output result.json\n" +
      "  (On all platforms, include both --input and --output flags.)",
  );
}

if (!fs.existsSync(args.input)) {
  cliError(`Input file not found: ${args.input}`);
}

let cases;
try {
  cases = loadCasesFile(args.input);
} catch (e) {
  if (e instanceof SyntaxError) {
    cliError(`Invalid JSON in input file: ${e.message}`);
  }
  if (e instanceof ZodError) {
    cliError(`Input schema invalid: ${e.errors.map((x) => x.path.join(".") || x.message).join("; ")}`);
  }
  if (e instanceof Error && e.message.includes("Duplicate signal")) {
    cliError(e.message);
  }
  cliError(`Could not load input: ${e instanceof Error ? e.message : String(e)}`);
}

console.error("Loaded cases:", safeJsonForLog(sanitizeCasesForLog(cases)));

const output = decide(cases, { evidenceMode: "supplied" });

try {
  fs.writeFileSync(args.output, `${JSON.stringify(output, null, 2)}\n`, "utf8");
} catch (e) {
  cliError(`Could not write output file: ${e instanceof Error ? e.message : String(e)}`);
}
console.error(`Wrote ${args.output}`);