import { test, expect } from "@playwright/test";
import { loadE2eIds } from "./fixture-ids";

test.describe("T12 protected artifacts", () => {
  test("unauthenticated presentation JSON returns 401", async ({ request }) => {
    const ids = loadE2eIds();
    expect((await request.get(`/api/presentations/${ids.manualPresentation}`)).status()).toBe(401);
  });

  test("unauthenticated PPTX download returns 401", async ({ request }) => {
    const ids = loadE2eIds();
    expect(
      (await request.get(`/api/presentations/${ids.manualPresentation}/download`)).status(),
    ).toBe(401);
  });

  test("unauthenticated capture image returns 401", async ({ request }) => {
    const ids = loadE2eIds();
    expect(
      (
        await request.get(
          `/api/presentations/${ids.manualPresentation}/capture?kind=pricing&competitor=lovable`,
        )
      ).status(),
    ).toBe(401);
  });
});