import { expect, test, type Page } from "@playwright/test";
import { openAriSignedIn } from "./helpers/ariSignedIn";

// Round 2, part C (Lance, Dec 8): the Ari page and Build my stack, in light and dark. Signed-out checks need no account and no
// model call; the signed-in order check signs in with the Clerk test user and sends nothing to Ari.
const IDS = "prog-cashout-crew,prog-night-aide,prog-peer-support";
const ARI = `/ari?ids=${IDS}`;
const EXPLAINER = "Ari is an AI explainer, not a case manager.";
const isDark = (page: Page) => page.evaluate(() => document.documentElement.classList.contains("dark"));
const toggle = (page: Page) => page.getByRole("banner").getByRole("button", { name: /^(Dark mode|Light mode)$/ });
async function switchTo(page: Page, mode: "dark" | "light") {
  await expect(async () => {
    if ((await isDark(page)) !== (mode === "dark")) await toggle(page).click();
    expect(await isDark(page)).toBe(mode === "dark");
  }).toPass({ timeout: 10_000 });
}
const lum = (c: string) => {
  const [r, g, b] = c.match(/[\d.]+/g)!.slice(0, 3).map(Number).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
// The first opaque background up the tree (the card), for text contrast.
const bgOf = (el: ReturnType<Page["locator"]>) =>
  el.evaluate((e) => {
    for (let n: Element | null = e; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (c !== "rgba(0, 0, 0, 0)") return c;
    }
    return "rgb(255, 255, 255)";
  });
const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const card = (page: Page) => main(page).locator('section[aria-labelledby="ari-panel-title"]');

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  for (const mode of ["light", "dark"] as const) {
    test.describe(`${mode} at ${viewport.width}`, () => {
      test.use({ viewport });

      test("Ari page: chips say where they came from and look like labels; the explainer is plain centered Ari-violet text; the card is roomy, symmetric and glows", async ({ page }) => {
        await page.goto(ARI);
        await card(page).locator('[data-ari-mode="signed-out"]').waitFor();
        await page.waitForTimeout(600);
        await switchTo(page, mode);
        const m = main(page);

        // 2. The line, then flat labels (not links, buttons or pills).
        const line = m.getByText("The programs you picked", { exact: true });
        await expect(line).toBeVisible();
        const chip = m.getByRole("listitem").filter({ hasText: "CashOut Crew" });
        const c = await chip.evaluate((e) => {
          const s = getComputedStyle(e);
          return {
            border: s.borderTopWidth,
            shadow: s.boxShadow,
            radius: parseFloat(s.borderTopLeftRadius),
            cursor: s.cursor,
            hasControl: !!e.querySelector("a, button, input") || !!e.closest("a, button"),
            fill: s.backgroundColor,
            color: s.color,
          };
        });
        expect(c.border).toBe("0px");
        expect(c.shadow).toBe("none");
        expect(c.radius).toBeLessThan(12); // a label, not a pill
        expect(c.cursor).not.toBe("pointer");
        expect(c.hasControl).toBe(false);
        expect(c.fill).not.toBe("rgba(0, 0, 0, 0)");
        expect(ratio(c.color, c.fill)).toBeGreaterThanOrEqual(4.5);
        expect(ratio(await line.evaluate((e) => getComputedStyle(e).color), await bgOf(line))).toBeGreaterThanOrEqual(4.5);
        expect((await line.boundingBox())!.y).toBeLessThan((await chip.boundingBox())!.y); // the line comes before the chips

        // 3. The explainer: plain, centered, no box. Hallmark fixes (Lance, Dec 11, item 4): Ari's violet, not the heading
        // color (logged in docs/logs/hallmark-fixes.md).
        const note = card(page).getByText(EXPLAINER, { exact: true });
        const n = await note.evaluate((e) => {
          const s = getComputedStyle(e);
          const h = getComputedStyle(document.querySelector("main h1")!);
          return { align: s.textAlign, color: s.color, h1: h.color, border: s.borderTopWidth, fill: s.backgroundColor, pad: parseFloat(s.paddingLeft), plain: e.closest("a, button") === null };
        });
        expect(n.align).toBe("center");
        expect(n.color).toBe(mode === "light" ? "rgb(109, 74, 224)" : "rgb(169, 155, 255)");
        expect(n.border).toBe("0px");
        expect(n.fill).toBe("rgba(0, 0, 0, 0)");
        expect(n.pad).toBe(0);
        expect(n.plain).toBe(true);
        expect(ratio(n.color, await bgOf(note))).toBeGreaterThanOrEqual(4.5);

        // 4. The card: equal padding all round, a 24 px radius, a soft glow, centered, and it doesn't move on hover.
        // Hallmark fixes (Lance, Dec 11, item 4): the glow is Ari's violet, not teal (logged in docs/logs/hallmark-fixes.md).
        const k = await card(page).evaluate((e) => {
          const s = getComputedStyle(e);
          return { pad: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft], radius: s.borderTopLeftRadius, shadow: s.boxShadow };
        });
        expect(new Set(k.pad).size).toBe(1);
        expect(parseFloat(k.pad[0])).toBeGreaterThanOrEqual(24);
        expect(k.radius).toBe("24px");
        expect(k.shadow).toMatch(mode === "light" ? /109, 74, 224/ : /169, 155, 255/);
        const box = (await card(page).boundingBox())!;
        const mb = (await m.boundingBox())!;
        expect(Math.abs(box.x - mb.x - (mb.x + mb.width - box.x - box.width))).toBeLessThan(2);
        await card(page).hover({ position: { x: 12, y: 12 } });
        await page.waitForTimeout(250);
        expect(await card(page).evaluate((e) => getComputedStyle(e).transform)).toBe("none");
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      });

      test("an Ari page with no picks says it's an example", async ({ page }) => {
        await page.goto("/ari");
        await card(page).locator('[data-ari-mode="signed-out"]').waitFor();
        await switchTo(page, mode);
        // Changed Dec 14, 2026 (radar sweep Dec 14, Lance approved): the new example line.
        await expect(main(page).getByText("Showing an example. Pick your own with Choose programs.", { exact: true })).toBeVisible();
        await expect(main(page).getByText("The programs you picked", { exact: true })).toHaveCount(0);
      });

      test("Build my stack: the site's own card style with a soft amber glow, not a light-blue edge", async ({ page }) => {
        await page.goto("/stack");
        await page.getByRole("group", { name: "First program" }).filter({ visible: true }).waitFor();
        await page.waitForTimeout(600);
        await switchTo(page, mode);
        for (const name of ["First program", "Second program"]) {
          const g = page.getByRole("group", { name }).filter({ visible: true });
          const s = await g.evaluate((e) => {
            const c = getComputedStyle(e);
            return { border: c.borderTopWidth, color: c.borderTopColor, shadow: c.boxShadow, fill: c.backgroundColor, pad: parseFloat(c.paddingTop) };
          });
          expect(s.border).toBe("1px");
          expect(s.shadow).toMatch(/255, 191, 71/);
          expect(s.shadow).not.toMatch(/31, 181, 167/);
          expect(s.pad).toBeGreaterThanOrEqual(24);
          // A neutral edge: red, green and blue close together (not the old teal/violet tint).
          const [r, gg, b] = s.color.match(/[\d.]+/g)!.map(Number);
          expect(Math.max(r, gg, b) - Math.min(r, gg, b)).toBeLessThan(40);
          const label = g.locator("label").first();
          expect(ratio(await label.evaluate((e) => getComputedStyle(e).color), s.fill)).toBeGreaterThanOrEqual(4.5);
          await g.hover();
          await page.waitForTimeout(250);
          expect(await g.evaluate((e) => getComputedStyle(e).transform)).toBe("none");
          await expect(g.locator("[data-step]")).toHaveText(name === "First program" ? "1" : "2");
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      });
    });
  }
}

test.describe("signed in", () => {
  test("the 3 questions, then the note, then one Ask Ari button; the keyboard goes in that order", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openAriSignedIn(page, ARI);
    const m = main(page);
    const q1 = m.getByRole("group", { name: "Do you need money coming in this month?" });
    const q3 = m.getByRole("group", { name: "How many hours a week can you work?" });
    const note = m.getByRole("textbox", { name: "What do you want to ask Ari?" });
    const ask = m.getByRole("button", { name: "Ask Ari", exact: true });
    await expect(q1).toBeVisible();
    const y = async (l: typeof q1) => (await l.boundingBox())!.y;
    expect(await y(q1)).toBeLessThan(await y(q3));
    expect(await y(q3)).toBeLessThan(await y(note));
    expect(await y(note)).toBeLessThan(await y(ask));
    await expect(m.getByRole("button", { name: /Ask Ari/ })).toHaveCount(1);
    // Keyboard: Tab from the last question reaches the note, then the one button.
    await q3.getByRole("radio", { checked: true }).focus(); // "Not sure" starts picked, and Tab leaves a radio group from the picked one
    await page.keyboard.press("Tab");
    await expect(note).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(ask).toBeFocused();
    expect(await m.getByText(EXPLAINER, { exact: true }).evaluate((e) => getComputedStyle(e).textAlign)).toBe("center");
  });
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
  test("nothing on the Ari card or the stack panels animates", async ({ page }) => {
    await page.goto(ARI);
    await card(page).locator('[data-ari-mode="signed-out"]').waitFor();
    await page.waitForTimeout(500);
    expect(await card(page).evaluate((e) => [e, ...e.querySelectorAll("*")].filter((x) => x.getAnimations().length > 0).length)).toBe(0);
    await page.goto("/stack");
    await page.getByRole("group", { name: "First program" }).filter({ visible: true }).waitFor();
    expect(await main(page).evaluate((e) => [...e.querySelectorAll("*")].filter((x) => x.getAnimations().length > 0).length)).toBe(0);
  });
});
