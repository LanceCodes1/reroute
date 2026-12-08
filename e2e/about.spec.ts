import { expect, test } from "@playwright/test";

// About page: reachable from the landing footer and the sidebar, labeled Sample data. No Ari, no database.
test("landing footer → About, sidebar item is current", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "About Reroute" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByText("Sample data, not real opportunities.").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "About" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("How it works shows three numbered road cards, and no sideways scroll on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/about");
  const cards = page.locator("[data-section=how]").locator("li");
  await expect(cards).toHaveCount(3);
  await expect(cards.locator("h3")).toHaveText(["Browse", "Compare", "Map it out"]);
  await expect(page.locator("[data-section=how]")).toHaveCount(1);
  await expect(page.locator("[data-section=how]").locator("svg").first()).toBeHidden(); // the road line is hidden on phones
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("the road line is fully drawn once it has scrolled into view", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 420 });
  await page.goto("/about");
  const how = page.locator("[data-section=how]");
  await expect(how).toHaveCount(1); // the shell briefly renders the page twice while it hydrates
  await how.scrollIntoViewIfNeeded();
  await expect(how.locator("mask line")).toHaveAttribute("stroke-dasharray", "1 1", { timeout: 5_000 });
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("the road line is fully drawn with no animation", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 420 });
    await page.goto("/about");
    await expect(page.locator("[data-section=how]")).toHaveCount(1);
    await expect(page.locator("[data-section=how]").locator("mask line")).toHaveAttribute(
      "stroke-dasharray",
      "1 1",
    );
  });
});
