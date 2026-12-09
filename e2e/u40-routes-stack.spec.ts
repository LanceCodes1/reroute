import { expect, test, type Page } from "@playwright/test";

// U40: Routes and Build my stack polish. No Ari, no database writes (the stack saves in this browser only).
// Visible-only matches: the shell can briefly hold a hidden copy of a page while it hydrates.
const v = (page: Page, role: Parameters<Page["getByRole"]>[0], name: string | RegExp) => page.getByRole(role, { name }).filter({ visible: true });
const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
async function hydrated(page: Page) {
  await page.locator("h1").filter({ visible: true }).first().waitFor();
  await page.waitForTimeout(600);
}

test.describe("Routes", () => {
  test("1280×800: the one-line intro, then the road's bars and all three key moments on the first screen", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/routes");
    await hydrated(page);
    await expect(page.getByText("Three fictional first years home, month by month. See where each road led before you pick yours.").filter({ visible: true })).toBeVisible();
    const panel = page.getByRole("tabpanel").filter({ visible: true });
    const bars = (await panel.locator("figure > div[aria-hidden=true]").boundingBox())!;
    expect(bars.y + bars.height).toBeLessThanOrEqual(800);
    // Changed Dec 8, 2026 (U47, Lance approved: tests about the old Key moments list): the three key moments are now three
    // turning-point cards. Same check: all three on the first screen.
    const moments = panel.getByRole("region", { name: "Turning points" }).locator("details > summary");
    await expect(moments).toHaveCount(3);
    for (const m of await moments.all()) await expect(m).toBeInViewport({ ratio: 1 });
  });

  test("a program name in a key moment opens that program's page", async ({ page }) => {
    await page.goto("/routes");
    await hydrated(page);
    // Changed Dec 8, 2026 (U47, Lance approved: tests about the old Key moments list): Month 4 is the "Pivoted" card, which
    // starts closed; open it, then follow the program link.
    const turning = page.getByRole("tabpanel").filter({ visible: true }).getByRole("region", { name: "Turning points" });
    await turning.locator("details").nth(1).locator("summary").click();
    const link = turning.getByRole("link", { name: "Studio Crew Pathway" });
    await expect(link).toHaveAttribute("href", "/programs/prog-studio-crew");
    await link.click();
    await expect(page).toHaveURL(/\/programs\/prog-studio-crew$/);
    // The program page reads the database; under a parallel run it can show "Loading program…" for a few seconds.
    await expect(page.locator("h1").filter({ visible: true })).toHaveText("Studio Crew Pathway", { timeout: 15_000 });
  });

  test("hover: a strip card lifts with a glow; the totals don't move", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/routes");
    await hydrated(page);
    const card = page.getByRole("region", { name: "All three side by side" }).getByRole("button", { name: /Steady training/ });
    await card.hover();
    await page.waitForTimeout(250);
    const c = await card.evaluate((e) => ({ t: getComputedStyle(e).transform, s: getComputedStyle(e).boxShadow }));
    expect(c.t).toMatch(/matrix\(1, 0, 0, 1, 0, -2\)/);
    expect(c.s).not.toBe("none");
    const total = page.getByRole("tabpanel").filter({ visible: true }).locator("dd").first();
    await total.hover();
    await page.waitForTimeout(250);
    expect(await total.evaluate((e) => getComputedStyle(e).transform)).toBe("none");
  });

  test("390 px: no sideways scroll, program links tappable (44 px+)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/routes");
    await hydrated(page);
    expect(await noSideways(page)).toBe(true);
    // Changed Dec 8, 2026 (U47, Lance approved: tests about the old Key moments list): open the "Pivoted" card first.
    const turning = page.getByRole("tabpanel").filter({ visible: true }).getByRole("region", { name: "Turning points" });
    await turning.locator("details").nth(1).locator("summary").click();
    const links = turning.getByRole("link");
    await expect(links).toHaveCount(1); // Short-term income: Month 4, Studio Crew Pathway
    for (const link of await links.all()) {
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
});

test.describe("Build my stack", () => {
  test("one line says what it does", async ({ page }) => {
    await page.goto("/stack");
    await expect(page.locator("header p").filter({ visible: true })).toHaveText("Pick two programs, see your money month by month.");
    await expect(page.getByText("Sample data, not real opportunities.").filter({ visible: true })).toBeVisible();
  });

  for (const s of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    test(`${s.width} px: the result reads at a glance (totals first, who pays when in words, names linked)`, async ({ page }) => {
      await page.setViewportSize(s);
      await page.goto("/stack");
      await hydrated(page);
      await v(page, "button", "Try an example").click();
      const result = page.locator("article[aria-labelledby=stack-result]").filter({ visible: true });
      await expect(result).toBeVisible();
      // The three big figures come right under the heading, above the bars.
      const totals = (await result.locator("dl").boundingBox())!;
      const bars = (await result.locator("[data-stack-bars]").boundingBox())!;
      expect(totals.y).toBeLessThan(bars.y);
      await expect(result.locator("dt")).toHaveText(["Over Year 1", "Months at $0", "First paid month"]);
      // Who pays which months, in words under the bars (never color alone).
      // Changed Dec 8, 2026 (U46, Lance approved: tests naming the old example pair): the example is now CashOut Crew
      // (Month 1) and Peer Support Specialist Scholarship (Month 2). Same checks: both named in words with their months,
      // and both linked.
      const band = result.locator("[data-payer-band]");
      await expect(band).toContainText("CashOut Crew");
      await expect(band).toContainText("Peer Support Specialist Scholarship");
      await expect(band).toContainText("Month 1");
      await expect(band).toContainText("Months 3–12");
      // Program names link to their pages.
      await expect(result.getByRole("link", { name: "CashOut Crew" }).first()).toHaveAttribute("href", "/programs/prog-cashout-crew");
      await expect(result.getByRole("link", { name: /Peer Support Specialist Scholarship/ }).first()).toHaveAttribute("href", "/programs/prog-peer-support");
      await expect(page.locator("main").filter({ visible: true })).not.toContainText(/\bbest\b|\bwinner\b|\brank/i);
      expect(await noSideways(page)).toBe(true);
    });
  }

  test("Try an example and Clear lift on hover (buttons); the result card itself doesn't", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/stack");
    await hydrated(page);
    const tryIt = v(page, "button", "Try an example");
    await tryIt.hover();
    await page.waitForTimeout(250);
    expect(await tryIt.evaluate((e) => getComputedStyle(e).transform)).toMatch(/matrix\(1, 0, 0, 1, 0, -2\)/);
    await tryIt.click();
    const card = page.locator("article[aria-labelledby=stack-result]").filter({ visible: true });
    await card.locator("dl").hover();
    await page.waitForTimeout(250);
    expect(await card.evaluate((e) => getComputedStyle(e).transform)).toBe("none");
    const clear = v(page, "button", "Clear");
    await expect(clear).toHaveClass(/\blift\b/);
  });
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });

  test("hover keeps the glow but nothing moves, on both pages", async ({ page }) => {
    await page.goto("/routes");
    await hydrated(page);
    const card = page.getByRole("region", { name: "All three side by side" }).getByRole("button", { name: /Steady training/ });
    await card.hover();
    await page.waitForTimeout(250);
    expect(await card.evaluate((e) => getComputedStyle(e).transform)).toBe("none");
    await page.goto("/stack");
    await hydrated(page);
    const clear = v(page, "button", "Clear");
    await clear.hover();
    await page.waitForTimeout(250);
    expect(await clear.evaluate((e) => getComputedStyle(e).transform)).toBe("none");
  });
});
