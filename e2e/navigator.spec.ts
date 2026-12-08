import { expect, test } from "@playwright/test";

// Signed out: /navigator shows the sign-in prompt, not the dashboard (the landing footer no longer links here, U41).
test("signed-out /navigator shows the sign-in prompt", async ({ page }) => {
  // Changed Dec 8, 2026 (U41 item 1, Lance approved): the landing footer no longer links to /navigator, so go there directly.
  await page.goto("/navigator");
  await expect(page).toHaveURL(/\/navigator$/);

  await expect(page.getByText("Sign in to use Admin · Navigator tools.").filter({ visible: true })).toBeVisible();
  // Scoped to main: the site header also has a "Sign in" link.
  await expect(page.getByRole("main").getByRole("link", { name: "Sign in", exact: true })).toHaveAttribute("href", "/sign-in?redirect_url=%2Fnavigator"); // U42 (Lance OK): Admin returns to /navigator
  await expect(page.getByRole("heading", { name: "Dashboard" })).toHaveCount(0);
  await expect(page.getByText("You don't have Admin · Navigator access.")).toHaveCount(0);
});
