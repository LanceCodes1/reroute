import { expect, test } from "@playwright/test";

// Signed out: the footer link reaches /navigator, which shows the sign-in prompt, not the dashboard.
test("signed-out /navigator shows the sign-in prompt", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Navigator sign-in" }).click();
  await expect(page).toHaveURL(/\/navigator$/);

  await expect(page.getByText("Sign in to use Admin · Navigator tools.").filter({ visible: true })).toBeVisible();
  // Scoped to main: the site header also has a "Sign in" link.
  await expect(page.getByRole("main").getByRole("link", { name: "Sign in", exact: true })).toHaveAttribute("href", "/sign-in?redirect_url=%2Fnavigator"); // U42 (Lance OK): Admin returns to /navigator
  await expect(page.getByRole("heading", { name: "Dashboard" })).toHaveCount(0);
  await expect(page.getByText("You don't have Admin · Navigator access.")).toHaveCount(0);
});
