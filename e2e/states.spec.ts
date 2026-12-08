import { expect, test } from "@playwright/test";

// L3: the "what could go wrong on stage" states, each with plain words and one clear next step. No Ari, no database writes.
test.use({ viewport: { width: 390, height: 844 } });

const fits = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test("a page that doesn't exist: the 404 page, with a way to the programs and the home page", async ({ page }) => {
  const res = await page.goto("/this-page-does-not-exist");
  expect(res!.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "We can't find that page." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to the home page" })).toBeVisible();
  await page.getByRole("link", { name: "Explore programs" }).click();
  await expect(page).toHaveURL(/\/programs$/);
});

test("an unknown program: 'Program not found', and a button back to all programs", async ({ page }) => {
  await page.goto("/programs/no-such-program");
  await expect(page.getByRole("heading", { name: "Program not found" })).toBeVisible();
  await expect(page.getByText("It may have been retired, or the link may be old.").filter({ visible: true })).toBeVisible();
  await page.getByRole("link", { name: "See all programs" }).click();
  await expect(page).toHaveURL(/\/programs$/);
});

test("compare with no programs: asks for 2 or 3 and offers Choose programs", async ({ page }) => {
  await page.goto("/compare");
  await expect(page.getByText("Pick 2 or 3 programs to compare.").filter({ visible: true })).toBeVisible();
  expect(await fits(page)).toBe(true); // the long example button wraps instead of widening the page
  const example = page.getByRole("link", { name: "See an example: CashOut vs Gold Coast vs Big Rig" });
  await expect(example).toBeVisible();
  // The label wraps inside its button instead of running out past the border.
  expect(await example.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.getByRole("link", { name: "Choose programs" }).click();
  await expect(page).toHaveURL(/\/programs$/);
});

test("compare with bad ids and one real program: says what was removed and asks for more", async ({ page }) => {
  await page.goto("/compare?ids=prog-cashout-crew,not-real-one,not-real-two");
  await expect(page.getByText("2 programs couldn't be found and were removed.").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Pick 2 or 3 programs to compare.").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Choose programs" })).toBeVisible();
  expect(await fits(page)).toBe(true);
});

test("compare with only one program: asks for another", async ({ page }) => {
  await page.goto("/compare?ids=prog-cashout-crew");
  await expect(page.getByText("Pick 2 or 3 programs to compare.").filter({ visible: true })).toBeVisible();
});

test("build my stack with nothing picked: says what to do", async ({ page }) => {
  await page.goto("/stack");
  await expect(page.getByText("Pick two programs to see your money line.").filter({ visible: true })).toBeVisible();
});
