import { test, expect } from "@playwright/test";

// Site description (Lance, Dec 11): the rendered <meta name="description"> and the served manifest match the hero subline.
const LINE = "Paid programs for people coming home. See what each one pays and where people who went before you ended up.";

test.describe("site description", () => {
  test("the page head has exactly one meta description, word for word", async ({ page }) => {
    await page.goto("/");
    const meta = page.locator('head meta[name="description"]');
    await expect(meta).toHaveCount(1);
    await expect(meta).toHaveAttribute("content", LINE);
  });

  test("the served manifest has the same description", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBe(true);
    expect((await res.json()).description).toBe(LINE);
  });
});
