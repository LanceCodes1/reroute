import { expect, test, type Page } from "@playwright/test";

// U19 "Meet the creator". Visible-only text matches: the app keeps hidden copies of earlier pages.
const visible = (page: Page, text: string | RegExp, exact = true) => page.getByText(text, { exact }).filter({ visible: true });

test("About → Meet the creator: heading, the three section headings, and the LG placeholder", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("link", { name: "Meet the creator →" }).click();
  await expect(page).toHaveURL(/\/about\/creator$/);

  await expect(page.getByRole("heading", { level: 1, name: "Meet the creator" })).toBeVisible();
  for (const name of ["The road home", "Since coming home", "What's next"]) {
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  }
  await expect(visible(page, "LG")).toBeVisible();
});

test("with the links empty, no Portfolio or LinkedIn button renders", async ({ page }) => {
  await page.goto("/about/creator");
  await expect(page.getByRole("heading", { level: 1, name: "Meet the creator" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Portfolio" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "LinkedIn" })).toHaveCount(0);
});

test("keyboard: Tab reaches the back link (and any buttons) with a visible 3 px focus ring", async ({ page }) => {
  await page.goto("/about/creator");
  await expect(page.getByRole("heading", { level: 1, name: "Meet the creator" })).toBeVisible();
  const targets = ["Back to About", "Portfolio", "LinkedIn"];
  const reached: { name: string; ring: boolean }[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      return { name: (el.textContent ?? "").trim(), ring: s.outlineStyle === "solid" && parseFloat(s.outlineWidth) >= 3 };
    });
    if (stop && targets.some((t) => stop.name.includes(t))) reached.push(stop);
    if (stop?.name.includes("Back to About")) break;
  }
  expect(reached.map((r) => r.name).some((n) => n.includes("Back to About")), "Tab never reached the back link").toBe(true);
  expect(reached.filter((r) => !r.ring), "stops without a visible 3 px focus ring").toEqual([]);
});
