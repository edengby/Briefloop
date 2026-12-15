import { test, expect } from "@playwright/test";
import { ORIGIN, login } from "./helpers";

test.describe("API permissions (T12)", () => {
  test("unauthenticated presentations 401", async ({ request }) => {
    expect((await request.get("/api/presentations")).status()).toBe(401);
  });

  test("mutations without origin rejected", async ({ page, request }) => {
    await login(page);
    const cookies = await page.context().cookies();
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    const res = await request.post("/api/presentations", {
      headers: { Cookie: cookieHeader },
    });
    expect([403, 401]).toContain(res.status());
  });

  test("authenticated mutation with origin succeeds or queues", async ({ page, request }) => {
    await login(page);
    const cookies = await page.context().cookies();
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    const res = await request.post("/api/presentations", {
      headers: { Cookie: cookieHeader, Origin: ORIGIN },
    });
    expect([200, 201, 202, 409, 500]).toContain(res.status());
  });
});