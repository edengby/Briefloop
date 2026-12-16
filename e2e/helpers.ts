import { expect, type Page } from "@playwright/test";

export const PASSWORD = "mondaybrief";
export const ORIGIN = process.env.BRIEFLOOP_E2E_URL ?? "http://127.0.0.1:3010";

export async function login(page: Page): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.goto("/login");
    await page.locator("#briefloop-password").fill(PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    try {
      await expect(
        page.getByRole("button", { name: /new briefing|generate/i }),
      ).toBeVisible({
        timeout: 10_000,
      });
      return;
    } catch {
      await page.waitForTimeout(1500);
    }
  }
  throw new Error("Login failed after retries");
}

export async function apiHeaders(origin = ORIGIN): Promise<Record<string, string>> {
  return { Origin: origin };
}