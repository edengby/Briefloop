import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    env: {
      PRICING_EXTRACTION_PROVIDER: "dom",
      BRIEFLOOP_COLLECTION_PROVIDER: "playwright",
    },
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/core/**", "src/collectors/extract/**"],
      thresholds: {
        lines: 85,
        branches: 75,
        "src/core/compare.ts": { lines: 95, branches: 90 },
        "src/core/decide.ts": { lines: 90, branches: 85 },
        "src/core/schemas/parse-cases.ts": { lines: 95, branches: 90 },
        "src/core/url-safety.ts": { lines: 90, branches: 80 },
        "src/core/pricing-normalize.ts": { lines: 90, branches: 80 },
      },
    },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
});