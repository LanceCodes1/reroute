import { test, expect, type Page } from "@playwright/test";

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};
const logo = (page: Page) => page.getByRole("link", { name: "Reroute home" }).filter({ visible: true });
const lockup = (page: Page) => logo(page).locator("[data-lockup]");
const setTheme = (page: Page, t: "light" | "dark") =>
  page.addInitScript((m) => localStorage.setItem("theme", m), t);

for (const [w, h] of [[1280, 800], [390, 800]] as const) {
  for (const theme of ["light", "dark"] as const) {
    for (const path of ["/", "/programs"]) {
      test(`${path} at ${w} in ${theme}: on-dark lockup (header is midnight in both themes), named "Reroute home"`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await setTheme(page, theme);
        await page.goto(path);
        await expect(logo(page)).toHaveCount(1);
        await expect(logo(page)).toHaveAttribute("href", "/");
        await expect(lockup(page)).toHaveAttribute("data-lockup", "dark");
        await expect(lockup(page)).toHaveAttribute("aria-hidden", "true");
        await expect(lockup(page).locator("svg")).toBeVisible();
        await expect(lockup(page).locator("[data-lockup-text]")).toHaveText("eroute");
        const css = (sel: string) => lockup(page).locator(sel).evaluate((el) => getComputedStyle(el).color);
        expect(await css("[data-lockup-e]")).toBe(rgb("#F5F1E8"));
        expect(await css("[data-lockup-route]")).toBe(rgb("#FFBF47"));
        expect(await lockup(page).locator("path").first().getAttribute("fill")).toBe("#F5F1E8");
        const font = await lockup(page).locator("[data-lockup-route]").evaluate((el) => getComputedStyle(el).fontFamily);
        expect(font).toMatch(/poppins/i);
        expect(await lockup(page).locator("[data-lockup-route]").evaluate((el) => getComputedStyle(el).fontWeight)).toBe("700");
      });
    }
  }
}

test.describe("hover, focus and motion", () => {
  const glow = (page: Page) => lockup(page).evaluate((el) => ({ f: getComputedStyle(el).filter, t: getComputedStyle(el).transform }));

  test("hover: amber glow and a 1px lift; header height does not change", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/programs");
    const header = page.getByRole("banner");
    const before = (await header.boundingBox())!.height;
    const logoBefore = (await logo(page).boundingBox())!;
    expect((await glow(page)).f).toBe("none");
    await logo(page).hover();
    await expect.poll(async () => (await glow(page)).f).toContain("rgba(255, 191, 71");
    await expect.poll(async () => (await glow(page)).t).toBe("matrix(1, 0, 0, 1, 0, -1)");
    expect((await header.boundingBox())!.height).toBe(before);
    const logoAfter = (await logo(page).boundingBox())!;
    expect(logoAfter).toEqual(logoBefore); // the link box never moves; only the picture inside lifts
  });

  test("keyboard focus: the same glow and lift, and the focus ring is still there", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/programs");
    await logo(page).focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(logo(page)).toBeFocused();
    await expect.poll(async () => (await glow(page)).f).toContain("rgba(255, 191, 71");
    await expect.poll(async () => (await glow(page)).t).toBe("matrix(1, 0, 0, 1, 0, -1)");
    expect(await logo(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  });

  test("Reduce Motion: glow only, no movement", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/programs");
    await logo(page).hover();
    await expect.poll(async () => (await glow(page)).f).toContain("rgba(255, 191, 71");
    expect((await glow(page)).t).toBe("none");
  });
});

test("header height at 1280 is 56px and the landing bar is at least 64px (unchanged)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/programs");
  expect((await page.getByRole("banner").boundingBox())!.height).toBe(56); // 3.5rem, the same as before the lockup (AppShell comment)
  await page.goto("/");
  expect((await page.getByRole("banner").boundingBox())!.height).toBeGreaterThanOrEqual(64);
});
