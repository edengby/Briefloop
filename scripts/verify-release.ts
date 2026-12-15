#!/usr/bin/env tsx
import { spawnSync } from "node:child_process";

function run(cmd: string, args: string[]): void {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: true });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")} failed`);
}

run("tsx", ["src/cli/run.ts", "--input", "fixtures/controlled/assignment-sample-cases.json", "--output", "fixtures/proof-output/cli-sample-result.json"]);
console.log("verify-release: cli sample ok");