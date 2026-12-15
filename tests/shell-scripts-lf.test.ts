import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("shell scripts use LF line endings", () => {
  const scripts = [
    "scripts/docker-entrypoint.sh",
    "scripts/linux-ci-verify.sh",
  ];

  for (const rel of scripts) {
    it(`${rel} has no CRLF`, () => {
      const buf = fs.readFileSync(path.join(process.cwd(), rel));
      expect(buf.includes(Buffer.from("\r\n"))).toBe(false);
    });
  }
});