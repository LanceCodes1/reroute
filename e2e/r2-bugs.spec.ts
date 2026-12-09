import { expect, test, type Page } from "@playwright/test";

// Round 2 bugs (Lance, Dec 8). No sign-in, no Ari call, no database writes: picks live in this tab only.
const THREE = ["CashOut Crew", "Gold Coast Solar Fellowship", "Big Rig Academy"];
const MIDNIGHT = "rgb(16, 24, 32)";
const AMBER = "255, 191, 71";
const TEAL = "0, 121, 111";

async function openBrowse(page: Page) {
  await page.goto("/programs");
  await page.getByRole("checkbox").first().waitFor();
  await page.waitForTimeout(500); // hydrated: the checkboxes answer
}
async function pick(page: Page, names: string[]) {
  for (const name of names) {
    const box = page.getByRole("checkbox", { name: `Compare ${name}` });
    await expect(async () => {
      await box.check();
      await expect(box).toBeChecked();
    }).toPass({ timeout: 10_000 });
  }
}
const compareButton = (page: Page) => page.getByRole("link", { name: "Compare →" });
// The visible background at a point: the first element up the tree that paints one.
const bgAt = (page: Page, x: number, y: number) =>
  page.evaluate(
    ([x, y]) => {
      let e: Element | null = document.elementFromPoint(x, y);
      while (e) {
        const bg = getComputedStyle(e).backgroundColor;
        if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") return bg;
        e = e.parentElement;
      }
      return "none";
    },
    [x, y],
  );

for (const width of [390, 1280]) {
  test.describe(`Browse at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("with 3 picked, clicking the title, text, a card, a gap, the background or a full card's Compare box never navigates", async ({ page }) => {
      await openBrowse(page);
      await pick(page, THREE);
      const stays = async (what: string, act: () => Promise<unknown>) => {
        await act();
        await page.waitForTimeout(600);
        await expect(page, what).toHaveURL(/\/programs$/);
      };
      await stays("page title", () => page.getByRole("heading", { level: 1, name: "Programs" }).click());
      await stays("tip line", () => page.getByText("Check Compare on 2 or 3 programs").click());
      const fourth = page.locator("article").filter({ has: page.locator("input:disabled") }).first();
      await stays("a card's org line", () => fourth.locator("p").first().click());
      await stays("a card's pay", () => fourth.locator("p").nth(1).click());
      // force: Playwright won't aim at a disabled box's label on its own; this is still a real mouse click on that spot.
      await stays("a full card's Compare box", () => fourth.getByText("Compare", { exact: true }).click({ force: true }));
      const firstCard = (await page.locator("article").first().boundingBox())!;
      await stays("the card's empty corner", () => page.mouse.click(firstCard.x + firstCard.width - 12, firstCard.y + firstCard.height - 12));
      const main = (await page.locator("main").filter({ visible: true }).boundingBox())!;
      await stays("the gap under the title", () => page.mouse.click(main.x + main.width - 6, main.y + 6));
      await stays("uncheck", () => page.getByRole("checkbox", { name: `Compare ${THREE[0]}` }).uncheck());
      await stays("check again", () => page.getByRole("checkbox", { name: `Compare ${THREE[0]}` }).check());
      // Only the Compare button goes to Compare.
      await compareButton(page).click();
      await expect(page).toHaveURL(/\/compare\?ids=/);
    });

    test("the program name still opens its page", async ({ page }) => {
      await openBrowse(page);
      await page.getByRole("link", { name: "CashOut Crew", exact: true }).click();
      await expect(page).toHaveURL(/\/programs\/prog-cashout-crew$/);
    });

    test("with 2 picked, Compare is a big button right beside Clear, with a soft amber glow", async ({ page }) => {
      await openBrowse(page);
      await pick(page, THREE.slice(0, 2));
      const button = compareButton(page);
      const box = (await button.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(52);
      const clear = (await page.getByRole("button", { name: "Clear" }).boundingBox())!;
      expect(box.x - (clear.x + clear.width)).toBeLessThanOrEqual(24); // beside it, same row
      expect(Math.abs(box.y + box.height / 2 - (clear.y + clear.height / 2))).toBeLessThanOrEqual(4);
      expect(await button.evaluate((e) => getComputedStyle(e).boxShadow)).toContain(AMBER);
      if (width === 1280) {
        await button.hover(); // review fix: the glow stays on hover
        await page.waitForTimeout(250);
        expect(await button.evaluate((e) => getComputedStyle(e).boxShadow)).toContain(AMBER);
      }
    });
  });
}

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 1280, height: 900 } });

  test("the Compare button has no glow, and a program card doesn't lift on hover", async ({ page }) => {
    await openBrowse(page);
    await pick(page, THREE.slice(0, 2));
    expect(await compareButton(page).evaluate((e) => getComputedStyle(e).boxShadow)).not.toContain(AMBER);
    const card = page.locator("article").nth(3);
    await card.hover();
    await page.waitForTimeout(300);
    expect(await card.evaluate((e) => getComputedStyle(e).transform)).toBe("none");
  });
});

test.describe("Browse cards", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("every card wears the same soft colored shadow: teal in light, amber in dark", async ({ page }) => {
    await openBrowse(page);
    const shadows = await page.locator("article").evaluateAll((els) => els.map((e) => getComputedStyle(e).boxShadow));
    expect(shadows.length).toBeGreaterThan(3);
    for (const s of shadows) expect(s).toContain(TEAL);
    expect(new Set(shadows).size).toBe(1);
    await page.evaluate(() => {
      localStorage.setItem("reroute.theme", "dark");
    });
    await page.reload();
    await page.getByRole("checkbox").first().waitFor();
    const dark = await page.locator("article").evaluateAll((els) => els.map((e) => getComputedStyle(e).boxShadow));
    for (const s of dark) expect(s).toContain(AMBER);
  });

  test("a card lifts a little on hover and on keyboard focus of its name", async ({ page }) => {
    await openBrowse(page);
    const card = page.locator("article").nth(2);
    await card.hover();
    await expect.poll(() => card.evaluate((e) => getComputedStyle(e).transform)).not.toBe("none");
    await page.mouse.move(2, 2);
    await expect.poll(() => card.evaluate((e) => getComputedStyle(e).transform)).toBe("none");
    await card.getByRole("link").focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect.poll(() => card.evaluate((e) => getComputedStyle(e).transform)).not.toBe("none");
  });
});

for (const width of [1024, 1280]) {
  for (const mode of ["light", "dark"] as const) {
    test(`sidebar reaches the bottom of the screen at every scroll position (${width}, ${mode})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 720 });
      await page.addInitScript((m) => localStorage.setItem("reroute.theme", m), mode);
      await openBrowse(page);
      const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      expect(total).toBeGreaterThan(200); // a page long enough to scroll
      const positions = [0, 60, Math.round(total / 2), total, Math.round(total / 3), 30, 0];
      for (const y of positions) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        await page.waitForTimeout(150);
        for (const fromBottom of [1, 20, 56]) {
          expect(await bgAt(page, 12, 720 - fromBottom), `scrollY ${y}, ${fromBottom}px from the bottom`).toBe(MIDNIGHT);
        }
      }
    });
  }
}
