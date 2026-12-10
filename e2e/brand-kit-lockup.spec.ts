import { test, expect, type Page } from "@playwright/test";
import { measureInk } from "./helpers/inkGaps";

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

// Logo tweaks (Dec 9): about 15% larger (20px -> 23px), the mark tucked in close so it reads as one word.
test.describe("logo tweaks: size, gap, no overlap", () => {
  for (const [w, path] of [[1280, "/"], [1280, "/programs"], [1024, "/programs"], [390, "/programs"], [390, "/"]] as const) {
    test(`${path} at ${w}: lockup is 23px, mark hugs the word, header height holds, nothing overlaps`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto(path);
      const fs = await lockup(page).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(fs).toBeGreaterThanOrEqual(22.5);
      expect(fs).toBeLessThanOrEqual(23.5);
      // gap between the R and the "e" is about a letter space: under 0.12em
      const svg = (await lockup(page).locator("svg").boundingBox())!;
      const text = (await lockup(page).locator("[data-lockup-text]").boundingBox())!;
      const gap = text.x - (svg.x + svg.width);
      // Brand-fix 2: spaced by ink, so the mark's box now tucks up to 0.1em under the word's box (negative margin).
      expect(gap).toBeGreaterThanOrEqual(-0.1 * fs);
      expect(gap).toBeLessThanOrEqual(0.12 * fs);
      // mark is still as tall as the capitals (0.7em)
      expect(Math.abs(svg.height - 0.7 * fs)).toBeLessThan(1);
      // header height unchanged: 56 on app pages from md up, the landing bar >= 64
      const header = (await page.getByRole("banner").boundingBox())!;
      if (path === "/programs" && w >= 768) expect(header.height).toBe(56);
      if (path === "/") expect(header.height).toBeGreaterThanOrEqual(64);
      // nothing overlaps the logo to its right
      const l = (await logo(page).boundingBox())!;
      for (const el of [
        page.getByRole("banner").getByText("Sample data", { exact: false }).first(),
        page.getByRole("banner").getByRole("link", { name: /Sign (in|out)/ }),
        page.getByRole("banner").getByRole("button", { name: /dark|light|theme/i }),
      ]) {
        if (!(await el.count()) || !(await el.first().isVisible())) continue;
        const b = (await el.first().boundingBox())!;
        const sameRow = b.y < l.y + l.height && b.y + b.height > l.y;
        if (sameRow) expect(b.x).toBeGreaterThanOrEqual(l.x + l.width + 4);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }

  test("the header lockup is the kit's on-dark road R: cream R plus the 28 amber dashes", async ({ page }) => {
    await page.goto("/programs");
    const fills = await lockup(page).locator("svg path").evaluateAll((ps) => ps.map((p) => p.getAttribute("fill")));
    expect(fills.filter((f) => f === "#F5F1E8")).toHaveLength(2);
    expect(fills.filter((f) => f === "#FFBF47")).toHaveLength(28);
  });
});

// Brand-fix 2 (Dec 9): space the mark by its ink. On a 2x screenshot at 23 px the empty pixels between the R's ink and the
// "e" must equal the gap between the "e" and the "r", within 1 px (both the plain left-to-right gap and the closest
// same-row clearance, which is the one the eye reads because the R's bowl sits high and its leg sweeps away).
test.describe("logo spacing by ink (2x screenshot)", () => {
  test.use({ deviceScaleFactor: 2 });
  for (const [w, path, where] of [[1280, "/", "landing top bar"], [1280, "/programs", "app header"], [390, "/programs", "phone header"]] as const) {
    test(`${where} (${path} at ${w}): R to e matches e to r, ±1 px; nothing else moves`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto(path);
      await expect(logo(page)).toHaveCount(1);
      await page.waitForTimeout(500); // fonts settled
      const ink = await measureInk(page, lockup(page));
      expect(Math.abs(ink.gaps[0] - ink.gaps[1]), `plain gaps ${ink.gaps}`).toBeLessThanOrEqual(1);
      expect(Math.abs(ink.clearance[0] - ink.clearance[1]), `closest clearance ${ink.clearance}`).toBeLessThanOrEqual(1);
      expect(Math.abs(ink.bottoms[0] - ink.bottoms[1]), "R and e share a baseline").toBeLessThanOrEqual(2);
      if (path === "/programs" && w >= 768) expect((await page.getByRole("banner").boundingBox())!.height).toBe(56);
      await expect(page.getByRole("link", { name: "Reroute home" }).filter({ visible: true })).toHaveCount(1);
    });
  }
});
