import { expect, test } from "@playwright/test";

// The program name is the card's link; the Compare checkbox is independent of it.
// Changed Dec 8, 2026 (Round 2, Lance approved: Browse tests that relied on the old click behavior): the card is no longer
// a stretched link. A click on the card body, or on a full card's disabled Compare box, now stays on /programs.
const card = (page: import("@playwright/test").Page, name: string) =>
  page.locator("article").filter({ has: page.getByRole("link", { name, exact: true }) });

test("clicking the card body stays on Browse; the program name opens the program page", async ({ page }) => {
  await page.goto("/programs");
  await card(page, "CashOut Crew").locator("p").nth(1).click();
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/programs$/);
  await page.getByRole("link", { name: "CashOut Crew", exact: true }).click();
  await expect(page).toHaveURL(/\/programs\/prog-cashout-crew$/);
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

test("with 3 picked, clicking a disabled Compare label does nothing", async ({ page }) => {
  await page.goto("/programs");
  for (const name of ["CashOut Crew", "Gold Coast Solar Fellowship", "Big Rig Academy"]) {
    await page.getByRole("checkbox", { name: `Compare ${name}` }).check();
  }
  const fourth = page.locator("article").filter({ has: page.locator("input:disabled") }).first();
  await fourth.getByText("Compare", { exact: true }).click({ force: true });
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/\/programs$/);
  await expect(fourth.getByRole("checkbox")).not.toBeChecked();
});
