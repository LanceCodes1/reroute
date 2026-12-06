import { expect, test } from "@playwright/test";

// About page: reachable from the landing footer and the sidebar, labeled Sample data. No Ari, no database.
test("landing footer → About, sidebar item is current", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "About Reroute" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByText("Sample data, not real opportunities.")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "About" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
