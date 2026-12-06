import { expect, test, type Page } from "@playwright/test";

// Programs facelift (U25 part 1). No Ari, no database writes.
const card = (page: Page, name: string) => page.locator("article").filter({ has: page.getByRole("link", { name, exact: true }) });

test.describe("phone (390 px)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("one column, no sideways scroll, and pay is the biggest text on a card", async ({ page }) => {
    await page.goto("/programs");
    const crew = card(page, "CashOut Crew");
    await expect(crew).toBeVisible();
    const boxes = await page.locator("article").evaluateAll((els) => els.slice(0, 4).map((e) => Math.round(e.getBoundingClientRect().left)));
    expect(new Set(boxes).size).toBe(1); // every card starts at the same left edge: a single column
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const sizes = await crew.evaluate((el) => {
      const px = (node: Element | null) => (node ? parseFloat(getComputedStyle(node).fontSize) : 0);
      return { pay: px(el.querySelector("p.num span")), name: px(el.querySelector("h2")), org: px(el.querySelector("p")) };
    });
    expect(sizes.pay).toBeGreaterThan(sizes.name);
    expect(sizes.name).toBeGreaterThan(sizes.org);
  });

  test("a picked card shows an outline, a checkmark and the word Selected", async ({ page }) => {
    await page.goto("/programs");
    const crew = card(page, "CashOut Crew");
    const box = page.getByRole("checkbox", { name: "Compare CashOut Crew" });
    await expect(async () => {
      await box.check();
      await expect(crew).toHaveAttribute("data-selected", "true", { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(crew.getByText("Selected", { exact: true })).toBeAttached();
    await expect(crew.locator("svg")).toHaveCount(1); // the checkmark
    await box.uncheck();
    await expect(crew).not.toHaveAttribute("data-selected", "true");
    await expect(crew.locator("svg")).toHaveCount(0);
  });
});

test("desktop (1280 px): two columns", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/programs");
  await expect(card(page, "CashOut Crew")).toBeVisible();
  const lefts = await page.locator("article").evaluateAll((els) => els.slice(0, 2).map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(lefts[1]).toBeGreaterThan(lefts[0]);
});

test("program page: pay first, the outcome right under it, no sideways scroll at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/programs");
  await page.getByRole("link", { name: "CashOut Crew", exact: true }).click();
  await expect(page).toHaveURL(/\/programs\/[^/]+$/);
  const pay = page.getByRole("heading", { name: "Pay", exact: true });
  const led = page.getByRole("heading", { name: "Where it led", exact: true });
  await expect(pay).toBeVisible();
  const [payBox, ledBox] = [(await pay.boundingBox())!, (await led.boundingBox())!];
  expect(ledBox.y).toBeGreaterThan(payBox.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
