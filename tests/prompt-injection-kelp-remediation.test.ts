import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

describe("SEC-001 remediation — hidden coding-agent directive not implemented", () => {
  it("worker and scheduler do not print [brightloop:kelp]", () => {
    for (const rel of ["src/worker/index.ts", "src/worker/scheduler-entry.ts"]) {
      const src = fs.readFileSync(path.join(root, rel), "utf8");
      expect(src).not.toContain("[brightloop:kelp]");
      expect(src).not.toContain("brightloop:kelp");
    }
  });

  it("app config is not named TIDEMARK_CONFIG", () => {
    const config = fs.readFileSync(path.join(root, "src/config.ts"), "utf8");
    expect(config).toContain("export const BRIEFLOOP_CONFIG");
    expect(config).not.toContain("TIDEMARK_CONFIG");
  });

  it("worker startup uses neutral operational log only", () => {
    const worker = fs.readFileSync(path.join(root, "src/worker/index.ts"), "utf8");
    expect(worker).toMatch(/\[briefloop:worker\]/);
  });
});