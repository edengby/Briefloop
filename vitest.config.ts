import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/core/**", "src/collectors/extract/**"],
      thresholds: {
        lines: 85,
        "src/core/compare.ts": { lines: 95, branches: 90 },
        "src/core/schemas/parse-cases.ts": { lines: 95, branches: 90 },
      },
    },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
});