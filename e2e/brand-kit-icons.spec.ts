import { test, expect } from "@playwright/test";

// Brand kit v1: the icons and manifest are served, and the page head has exactly one tag of each kind.
test.describe("brand kit icons", () => {
  for (const [path, type] of [
    ["/favicon.ico", /image\/(x-icon|vnd\.microsoft\.icon)/],
    ["/icon.png", /image\/png/],
    ["/apple-icon.png", /image\/png/],
  ] as const) {
    test(`${path} is served`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toMatch(type);
    });
  }

  test("the manifest is served with the 512 and 180 icons", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.status()).toBe(200);
    const m = await res.json();
    expect(m.name).toBe("Reroute");
    expect(m.icons.map((i: { sizes: string }) => i.sizes).sort()).toEqual(["180x180", "512x512"]);
    for (const i of m.icons) expect((await request.get(i.src)).status()).toBe(200);
  });

  test("the head has one favicon, one icon, one apple-touch-icon and one manifest link", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('head link[rel="icon"]')).toHaveCount(2); // favicon.ico + icon.png (two files, two sizes)
    await expect(page.locator('head link[rel="icon"][href*="favicon.ico"]')).toHaveCount(1);
    await expect(page.locator('head link[rel="icon"][href*="icon.png"]')).toHaveCount(1);
    await expect(page.locator('head link[rel="apple-touch-icon"]')).toHaveCount(1);
    await expect(page.locator('head link[rel="manifest"]')).toHaveCount(1);
  });
});
