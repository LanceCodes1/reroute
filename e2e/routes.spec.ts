import { expect, test } from "@playwright/test";

// U21 Sample routes (Option A): one road at a time behind tabs, three key-moment pins, big totals, the month list
// folded, and a strip comparing all three. No Ari call, no database. Text matches are visible-only (Next keeps a
// hidden copy of earlier pages).
const visibleText = (page: import("@playwright/test").Page, text: string | RegExp) => page.getByText(text).filter({ visible: true });

test("routes: tabs show one road at a time, with its totals and three key moments", async ({ page }) => {
  await page.goto("/routes");
  // Changed Dec 8, 2026 (U43, Lance approved label-location changes): the label is in the app header; "Fictional" stays on
  // the page in its footer line.
  await expect(page.getByRole("banner").getByText("Sample data, not real opportunities.", { exact: true })).toBeVisible();
  await expect(visibleText(page, "Fictional routes built from sample data. Not a promise.")).toBeVisible();

  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveText(["Short-term income", "Steady training", "Combined pathway"]);
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");

  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("heading", { name: "Short-term income" })).toBeVisible();
  await expect(panel.getByText("Tomas Reyes (fictional).", { exact: false })).toBeVisible();
  await expect(panel.getByText("Earned in Year 1")).toBeVisible();
  await expect(panel.getByText("Months with no income")).toBeVisible();
  await expect(panel.getByText("How it ended")).toBeVisible();

  const moments = panel.getByRole("region", { name: "Key moments" }).getByRole("listitem");
  await expect(moments).toHaveCount(3);
  await expect(moments.nth(0)).toContainText("Month 3: First month with no income");
  await expect(moments.nth(2)).toContainText("Month 12: Ends the year with no job");

  // The month list is folded until asked for.
  const monthList = panel.locator("details");
  await expect(monthList).not.toHaveAttribute("open", "");
  await panel.getByText("See it month by month").click();
  await expect(monthList.locator("li")).toHaveCount(12);

  // Static HTML first: retry the click until React has hydrated and the tab really switches.
  await expect(async () => {
    await tabs.nth(2).click();
    await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true", { timeout: 500 });
  }).toPass();
  await expect(page.getByRole("tabpanel").getByRole("heading", { name: "Combined pathway" })).toBeVisible();
  await expect(page.getByRole("tabpanel").getByRole("region", { name: "Key moments" })).toContainText("Month 8: Starts a job");
});

test("routes: arrow keys move between tabs, and a strip item switches the tab", async ({ page }) => {
  await page.goto("/routes");
  const tabs = page.getByRole("tab");
  // /routes is static HTML: wait until a click really switches the tab (React has hydrated) before using keys.
  await expect(async () => {
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true", { timeout: 500 });
  }).toPass();
  await tabs.first().click();
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");

  const strip = page.getByRole("region", { name: "All three side by side" });
  await strip.getByRole("button", { name: /Steady training/ }).click();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(strip.getByRole("button", { name: /Steady training/ })).toHaveAttribute("aria-pressed", "true");
  // No winner: the strip never says best or ranks.
  await expect(strip).not.toContainText(/best|rank|winner/i);
});

// Changed Dec 6, 2026 (U24, Lance): the tabs now wrap instead of scrolling in their own box, so the third tab is
// visible at 390 px. Same no-sideways-scroll check, plus every tab fully on screen.
test("routes: no sideways page scroll on a phone, and all three tabs are fully visible", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/routes");
  // Changed Dec 7, 2026 (L2, Lance approved): wait for exactly 3 visible tabs before measuring. While the shell hydrates
  // the page can briefly hold a hidden second copy, whose tabs have no box (boundingBox() returned null).
  const tabs = page.getByRole("tab").filter({ visible: true });
  await expect(tabs).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  for (const tab of await tabs.all()) {
    const box = (await tab.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }
});
