import { defineConfig, devices } from "@playwright/test";

export const VIEWPORT = { width: 1440, height: 900 };

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 120_000,
  use: {
    ...devices["Desktop Chrome"],
    viewport: VIEWPORT,
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 BrightloopFeasibility/0.1",
  },
});