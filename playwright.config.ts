import { defineConfig } from "@playwright/test";

const baseURL = process.env.BRIEFLOOP_E2E_URL ?? "http://127.0.0.1:3010";

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.ts",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  use: {
    baseURL,
    screenshot: "only-on-failure",
    extraHTTPHeaders: { "x-forwarded-for": "playwright-e2e" },
  },
  reporter: [
    ["list"],
    ["html", { outputFolder: "docs/verification/playwright-report", open: "never" }],
    ["json", { outputFile: "docs/verification/playwright-results.json" }],
  ],
  webServer: undefined,
});