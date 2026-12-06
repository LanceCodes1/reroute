import { expect, test } from "@playwright/test";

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

    await nav.getByRole("button", { name: "More" }).click();
    const sheet = page.getByRole("dialog", { name: "More" });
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
    await nav.getByRole("button", { name: "More" }).click();
    await page.getByRole("dialog", { name: "More" }).getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(nav.getByRole("button", { name: "More" })).toHaveClass(/bg-action/);
    for (const item of await nav.locator("a, button").all()) {
      expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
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
