import { expect, test, type Page } from "@playwright/test";

// Select style (Lance, Dec 14): what actually renders. The selected look is a teal ring, a teal border and the teal fill;
// keyboard focus is the same teal; clickable chips lift on hover. Read only: no Ari call, no sign-in, no writes.
const TRIO = "prog-cashout-crew,prog-night-aide,prog-peer-support";
const TEAL = { light: "rgb(0, 121, 111)", dark: "rgb(46, 196, 160)" };
const FILL = { light: "rgb(230, 242, 240)", dark: "rgb(22, 51, 48)" };
const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });

async function open(page: Page, url: string, theme: "light" | "dark") {
  await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(url);
  await expect(main(page).locator("h1")).toBeVisible();
  await page.waitForTimeout(700);
}
const look = (e: Element) => {
  const s = getComputedStyle(e);
  return { ring: s.boxShadow, border: s.borderTopColor, fill: s.backgroundImage, outline: `${s.outlineStyle} ${s.outlineColor}` };
};

for (const theme of ["light", "dark"] as const) {
  test(`${theme}: the selected Routes tab has the teal ring, border and fill; keyboard focus is teal`, async ({ page }) => {
    await open(page, "/routes", theme);
    const tab = main(page).getByRole("tab", { selected: true });
    const l = await tab.evaluate(look);
    expect(l.ring).toContain(TEAL[theme]);
    expect(l.ring).toMatch(/0px 0px 0px 2px/);
    expect(l.border).toBe(TEAL[theme]);
    expect(l.fill).toContain(FILL[theme]);
    await tab.focus();
    await page.keyboard.press("ArrowRight");
    const focused = main(page).getByRole("tab", { selected: true });
    await expect.poll(() => focused.evaluate((e) => (e.matches(":focus-visible") ? getComputedStyle(e).outlineColor : "none"))).toBe(TEAL[theme]);
  });

  test(`${theme}: a picked "Ask another AI" chip has the teal look; an unpicked one lifts and tints on hover`, async ({ page }) => {
    await open(page, `/compare?ids=${TRIO}`, theme);
    const box = page.locator('section[aria-labelledby="ask-outside-title"]');
    await box.scrollIntoViewIfNeeded();
    const chips = box.locator("label");
    await chips.nth(0).click();
    const picked = await chips.nth(0).evaluate(look);
    expect(picked.ring).toContain(TEAL[theme]);
    expect(picked.border).toBe(TEAL[theme]);
    expect(picked.fill).toContain(FILL[theme]);
    const other = chips.nth(1);
    const rest = await other.evaluate((e) => getComputedStyle(e).backgroundColor);
    await other.hover();
    await expect.poll(() => other.evaluate((e) => getComputedStyle(e).transform)).not.toBe("none"); // rises
    expect(await other.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe(rest); // faint tint
  });

  test(`${theme}: picked Ask Ari chips have the teal look`, async ({ page }) => {
    await open(page, `/ari?ids=${TRIO}`, theme);
    const picked = main(page).locator("label:has(input:checked)").first();
    const l = await picked.evaluate(look);
    expect(l.ring).toContain(TEAL[theme]);
    expect(l.border).toBe(TEAL[theme]);
    expect(l.fill).toContain(FILL[theme]);
  });
}

test("Reduce Motion: a chip doesn't move on hover, it only gets the shadow", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(`/ari?ids=${TRIO}`);
  await expect(main(page).locator("h1")).toBeVisible();
  const chip = main(page).locator("label:has(input:not(:checked))").first();
  await chip.scrollIntoViewIfNeeded();
  await chip.hover();
  await page.waitForTimeout(300);
  const s = await chip.evaluate((e) => ({ t: getComputedStyle(e).transform, shadow: getComputedStyle(e).boxShadow }));
  expect(s.t).toBe("none");
  expect(s.shadow).not.toBe("none");
  await ctx.close();
});
