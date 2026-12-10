import { expect, test } from "@playwright/test";

// Landing facelift (U23 part 1). No Ari, no database.
test.describe("phone (390 px)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the top bar stays on one line, there is no sideways scroll, and the two actions show", async ({ page }) => {
    await page.goto("/");
    // The shell briefly shows its own header while the page hydrates; the landing page's bar is the one with Programs in it.
    const bar = page.locator("header").filter({ has: page.getByRole("link", { name: "Programs", exact: true }) }).first();
    await expect(bar.getByRole("link", { name: "Programs", exact: true })).toBeVisible();
    await expect(bar.getByRole("link", { name: "Routes", exact: true })).toBeVisible(); // the landing page has no phone nav, so Routes stays reachable here
    await expect(bar.getByRole("link", { name: "Sign in" })).toBeVisible();
    // Measure only after hydration (Sign in shows once Clerk has loaded, just above) and after the fonts have loaded, so a
    // late font swap can't change the height; 1 px tolerance for sub-pixel rounding (it once failed by a fraction of a pixel).
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await expect(page.locator("header").filter({ visible: true })).toHaveCount(1);
    expect((await bar.boundingBox())!.height).toBeLessThan(64 + 1); // one line (two lines were about 88 px)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByRole("link", { name: "Explore programs" })).toBeVisible();
    await expect(page.getByRole("link", { name: "See an example comparison" })).toBeVisible();
    for (const name of ["Explore programs", "See an example comparison"]) {
      // 0.5 px tolerance for sub-pixel rounding (it measured 51.99997 px on a preview; Lance approved, Dec 7).
      expect((await page.getByRole("link", { name }).boundingBox())!.height).toBeGreaterThanOrEqual(52 - 0.5);
    }
  });
});

// Changed Dec 8, 2026 (U41 item 1, Lance approved): the three steps became the road's four stops. Same checks.
// Changed Dec 9, 2026 (Round 3, Lance approved): the folded is/isn't panel is gone; the "What Reroute isn't" strip is always visible.
test("the road's four stops and the line under them, with the isn't strip always visible and no fold", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.locator("details")).toHaveCount(0);
  for (const step of ["See what each program pays.", "Put two or three side by side.", "Get the trade-offs in plain words.", "See your money month by month."]) {
    await expect(page.getByText(step, { exact: true }).filter({ visible: true })).toBeVisible();
  }
  await expect(page.getByText("No rankings. No pressure. You decide.", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("What Reroute is, and isn't")).toHaveCount(0);
  for (const line of ["Not a job board", "Doesn't rank or pick for you", "Not a case manager"]) {
    await expect(page.getByRole("list", { name: "What Reroute isn't" }).getByText(line, { exact: true }).filter({ visible: true })).toBeVisible();
  }
});

test("Explore programs opens the programs list", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Explore programs" }).click();
  await expect(page).toHaveURL(/\/programs$/);
});
