import { expect, test, type Page } from "@playwright/test";

async function openMore(page: Page) {
  await expect(async () => {
    await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "More" }).click();
    await expect(page.getByRole("dialog", { name: "More" })).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}

// Phone bottom nav (Lance, Dec 6): Explore, Compare, Routes, Ask Ari, More. No Ari call, no database.
test.describe("phone (390 px)", () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test("shows the five items, highlights the current page, and More opens Build my stack and About (no Admin signed out)", async ({ page }) => {
    await page.goto("/programs");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toHaveCount(1); // the sidebar is hidden on phones, and the shell briefly renders twice while it hydrates
    for (const name of ["Explore", "Compare", "Routes", "Ask Ari", "More"]) {
      await expect(nav.getByText(name, { exact: true })).toBeVisible();
    }
    await expect(nav.getByRole("link", { name: "Explore" })).toHaveAttribute("aria-current", "page");

    const sheet = page.getByRole("dialog", { name: "More" });
    await openMore(page); // retries: a click before the page has hydrated does nothing
    await expect(sheet.getByRole("link", { name: "Build my stack" })).toBeVisible();
    await expect(sheet.getByRole("link", { name: "About" })).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Admin" })).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(nav.getByRole("button", { name: "More" })).toBeFocused();
  });

  test("More → About lands on /about with More highlighted, and the nav items are 44 px or taller", async ({ page }) => {
    await page.goto("/programs");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toHaveCount(1);
    await openMore(page);
    await page.getByRole("dialog", { name: "More" }).getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(nav.getByRole("button", { name: "More" })).toHaveClass(/bg-action/);
    for (const item of await nav.locator("a, button").all()) {
      expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("the Compare bar stays fixed to the screen, above the nav, and the last card is not hidden behind it", async ({ page }) => {
    await page.goto("/programs");
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(1);
    // The shell briefly renders the page twice while it hydrates; only the visible copy counts.
    const boxes = page.locator("article input[type=checkbox]").filter({ visible: true });
    await expect(boxes.first()).toBeVisible();
    await boxes.nth(0).check();
    await boxes.nth(1).check();
    const bar = page.getByText("2 picked").filter({ visible: true });
    await expect(bar).toBeInViewport(); // visible without scrolling: it is fixed to the screen, not to the end of the page
    const nav = (await page.getByRole("navigation", { name: "Main" }).boundingBox())!;
    const barBox = (await bar.locator("xpath=ancestor::div[contains(@class,'fixed')][1]").boundingBox())!;
    expect(barBox.y + barBox.height).toBeLessThanOrEqual(nav.y + 1);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const last = (await page.locator("article").filter({ visible: true }).last().boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(barBox.y);
  });

  test("the nav fits in 320 px without sideways scroll", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/routes");
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

test.describe("desktop (1280 px)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("shows the sidebar and no bottom nav", async ({ page }) => {
    await page.goto("/programs");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toHaveCount(1);
    await expect(nav.getByRole("link", { name: "Browse" })).toBeVisible();
    await expect(nav.getByRole("button", { name: "More" })).toHaveCount(0);
  });
});
