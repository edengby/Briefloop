import { defineConfig } from "@playwright/test";

const baseURL = process.env.BRIEFLOOP_E2E_URL ?? "http://127.0.0.1:3010";

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  use: { baseURL },
  webServer: undefined,
});