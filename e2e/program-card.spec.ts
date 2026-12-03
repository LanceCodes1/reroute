import { expect, test } from "@playwright/test";

// Whole card is a link; the Compare checkbox is independent of it (stretched-link pattern).
const card = (page: import("@playwright/test").Page, name: string) =>
  page.locator("article").filter({ has: page.getByRole("link", { name, exact: true }) });

test("clicking the card body opens the program page", async ({ page }) => {
  await page.goto("/programs");
  // force: the link's ::after overlay is the real hit target, not the text we aim at.
  await card(page, "CashOut Crew").getByText("Compare", { exact: true }).locator("xpath=ancestor::article//p[2]").click({ force: true });
  await expect(page).toHaveURL(/\/programs\/[^/]+$/);
});

test("Compare checkbox toggles without navigating", async ({ page }) => {
  await page.goto("/programs");
  const box = page.getByRole("checkbox", { name: "Compare CashOut Crew" });
  await box.check();
  await expect(box).toBeChecked();
  await expect(page).toHaveURL(/\/programs$/);
  await box.uncheck();
  await expect(box).not.toBeChecked();
  await expect(page).toHaveURL(/\/programs$/);
});

test("with 3 picked, clicking a disabled Compare label opens that program", async ({ page }) => {
  await page.goto("/programs");
  for (const name of ["CashOut Crew", "Gold Coast Solar Fellowship", "Big Rig Academy"]) {
    await page.getByRole("checkbox", { name: `Compare ${name}` }).check();
  }
  const fourth = page.locator("article").filter({ has: page.locator("input:disabled") }).first();
  await fourth.getByText("Compare", { exact: true }).click({ force: true });
  await expect(page).toHaveURL(/\/programs\/[^/]+$/);
});
