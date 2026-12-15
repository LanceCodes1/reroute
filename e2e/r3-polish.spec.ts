import { expect, test, type Locator, type Page } from "@playwright/test";
import { contrastFailures } from "./helpers/contrast";

// Round 3 polish (Lance, Dec 9). Color roles: amber = main action, teal-green = the other option, violet = Ari's look only.
// Read only: no sign-in, no Ari call, no database writes. Visible-only matches (the shell can hold a hidden copy).
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const ARI = "/ari?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const AMBER = "rgb(255, 191, 71)";
const GREEN_FILL = "rgb(46, 196, 160)"; // --alt, both modes
const GREEN = { light: "rgb(0, 121, 111)", dark: "rgb(46, 196, 160)" }; // --path-3 and --alt-text
const EDGE = { light: "rgb(95, 107, 118)", dark: "rgb(141, 154, 164)" }; // --edge
const OLD_PINK = ["rgb(162, 59, 114)", "rgb(204, 121, 167)"];

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const css = (l: Locator, prop: string) => l.evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), prop);

async function open(page: Page, url: string, mode: "light" | "dark", width: number) {
  await page.addInitScript((m) => window.localStorage.setItem("reroute.theme", m), mode);
  await page.setViewportSize({ width, height: 900 });
  await page.goto(url);
  await main(page).waitFor();
}

for (const width of [390, 1280]) {
  for (const mode of ["light", "dark"] as const) {
    test.describe(`${mode} at ${width}`, () => {
      test("chart: the third path is teal-green everywhere it shows (line, band, tint, markers); no pink is left", async ({ page }) => {
        await open(page, TRIO, mode, width);
        await expect(main(page).locator("svg[role=group]")).toHaveCount(1);
        await page.waitForTimeout(900); // the chart's reveal has finished
        const token = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--path-3").trim());
        expect(token.toUpperCase()).toBe(mode === "light" ? "#00796F" : "#2EC4A0");
        // Every painted color inside the page's main column, resolved.
        const painted = await main(page).evaluate((m) => {
          const out = new Set<string>();
          for (const e of m.querySelectorAll("*")) {
            const s = getComputedStyle(e);
            for (const c of [s.fill, s.stroke, s.backgroundColor]) if (c && c !== "none") out.add(c);
          }
          return [...out];
        });
        for (const pink of OLD_PINK) expect(painted).not.toContain(pink);
        // Review fix: each third-path mark, one by one, renders the green (not just "some green somewhere").
        const svg = main(page).locator("svg[role=group]");
        const marks = {
          line: svg.locator("path[fill=none][stroke='var(--path-3)']"),
          band: svg.locator("path[fill='var(--path-3)']"),
          tint: svg.locator("[data-effort-tint][fill='var(--path-3)']"),
          marker: svg.locator(":is(circle, rect, polygon)[fill='var(--path-3)']:not([data-effort-tint])"),
        };
        for (const [what, l] of Object.entries(marks)) {
          expect(await l.count(), `${what} found`).toBeGreaterThan(0);
          const prop = what === "line" ? "stroke" : "fill";
          for (const c of await l.evaluateAll((els, p) => els.map((e) => getComputedStyle(e).getPropertyValue(p)), prop)) {
            expect(c, `${what} ${prop}`).toBe(GREEN[mode]);
          }
        }
        // The marker shapes stay, so color is never the only cue.
      });

      test("Ask Ari, signed out: 'Get my quick summary' has a teal-green outline and text (AA); sign-in stays amber", async ({ page }) => {
        await open(page, ARI, mode, width);
        const m = main(page);
        await m.locator('[data-ari-mode="signed-out"]').waitFor();
        const quick = m.getByRole("button", { name: "Get my quick summary", exact: true });
        await expect(quick).toBeVisible();
        expect(await css(quick, "color")).toBe(GREEN[mode]);
        expect(await css(quick, "border-top-color")).toBe(GREEN[mode]);
        expect(await css(quick, "background-color")).not.toBe(AMBER);
        expect((await quick.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        const aa = await contrastFailures(page, "main [aria-labelledby=ari-quick-title]");
        expect(aa.perRoot, "found and checked").toHaveLength(1);
        expect(aa.perRoot[0]).toBeGreaterThan(0);
        expect(aa.fails).toEqual([]);
        // The edge of the outline is a control edge: 3:1 against what it sits on.
        const edge = await quick.evaluate((e) => {
          const parse = (c: string) => c.match(/\d+/g)!.slice(0, 3).map(Number);
          const lum = ([r, g, b]: number[]) => {
            const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
          };
          let bg = "rgba(0, 0, 0, 0)";
          for (let p = e.parentElement; p && /rgba\(.*, 0\)|transparent/.test(bg); p = p.parentElement) bg = getComputedStyle(p).backgroundColor;
          if (/rgba\(.*, 0\)|transparent/.test(bg)) bg = getComputedStyle(document.body).backgroundColor;
          const [x, y] = [lum(parse(getComputedStyle(e).borderTopColor)), lum(parse(bg))].sort((a, b) => b - a);
          return (x + 0.05) / (y + 0.05);
        });
        expect(edge).toBeGreaterThanOrEqual(3);
        const signIn = m.getByRole("link", { name: "Sign in to ask Ari", exact: true });
        expect(await css(signIn, "background-color")).toBe(AMBER);
      });

      test("Ask another AI: quieter 44 px choices (first selected); Open buttons styled like Get my quick summary (teal-green outline and text, deeper tint on hover and focus), no logos; one amber button", async ({ page }) => {
        await open(page, TRIO, mode, width);
        const box = main(page).getByRole("region", { name: "Ask another AI" });
        await box.scrollIntoViewIfNeeded();
        const choices = box.locator("fieldset label");
        await expect(choices).toHaveCount(3);
        await expect(box.getByRole("radio").first()).toBeChecked();
        for (let i = 0; i < 3; i++) {
          const c = choices.nth(i);
          expect((await c.boundingBox())!.height, "a 44 px tap area").toBeGreaterThanOrEqual(44);
          expect(parseFloat(await css(c, "font-size")), "smaller than body text").toBeLessThan(16);
          // Changed Dec 11 (Lance, hallmark fixes item 1: one selection style): every choice keeps the quiet 1 px edge;
          // the picked one gets the shared 2 px ring + a check (was a 2 px edge, Dec 9, PR #83).
          expect(await css(c, "border-top-width"), "a quiet 1 px edge").toBe("1px");
          expect(await css(c, "box-shadow"), i === 0 ? "the picked one: the 2 px selected ring" : "unpicked: no ring").toMatch(i === 0 ? /0px 0px 0px 2px/ : /^none$|0px 0px 0px 0px/);
          // Lance approved: selected look is teal (Dec 14, select-style). The picked choice's border is the selected teal
          // (same hex as GREEN); unpicked choices keep the 3:1 control edge. Was: every choice EDGE[mode].
          expect(await css(c, "border-top-color"), i === 0 ? "the picked one: the teal selected border" : "the 3:1 control edge").toBe(i === 0 ? GREEN[mode] : EDGE[mode]);
        }
        expect(Number(await css(choices.nth(1), "font-weight")), "an unpicked choice is plain").toBeLessThanOrEqual(400);
        expect(Number(await css(choices.nth(0), "font-weight")), "the picked one is still marked in words' weight too").toBeGreaterThanOrEqual(600);

        for (const name of ["Open in Claude ↗", "Open in ChatGPT ↗"]) {
          const link = box.getByRole("link", { name, exact: true });
          // Brand-fix (Lance, Dec 9): the solid fill was too loud. Same look as the quick-summary button: teal-green
          // outline and text, never solid, and a deeper tint on hover and on keyboard focus.
          expect(await css(link, "color")).toBe(GREEN[mode]);
          expect(await css(link, "border-top-color")).toBe(GREEN[mode]);
          expect(await css(link, "border-top-width")).toBe("1px");
          expect(await css(link, "border-top-left-radius")).toBe("16px");
          expect(await css(link, "background-color")).not.toBe(GREEN_FILL);
          expect(await css(link, "background-color")).not.toBe(AMBER);
          const rest = await css(link, "background-color");
          await link.hover();
          await expect.poll(() => css(link, "background-color")).not.toBe(rest);
          await page.mouse.move(0, 0);
          await link.focus();
          await page.keyboard.press("Shift+Tab");
          await page.keyboard.press("Tab");
          await expect(link).toBeFocused();
          await expect.poll(() => css(link, "background-color")).not.toBe(rest);
          expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
          await expect(link.locator("svg, img")).toHaveCount(0);
        }
        const aa = await contrastFailures(page, "main section[aria-labelledby=ask-outside-title]");
        expect(aa.perRoot, "found and checked").toHaveLength(1);
        expect(aa.perRoot[0]).toBeGreaterThan(0);
        expect(aa.fails).toEqual([]);

        // "Ask Ari about these" stays the only amber button on Compare.
        const amber = await main(page).evaluate(
          (m, amber) =>
            [...m.querySelectorAll("a, button, a *, button *")]
              .filter((e) => getComputedStyle(e).backgroundColor === amber && (e as HTMLElement).offsetParent !== null)
              .map((e) => (e.closest("a, button") as HTMLElement).innerText.trim()),
          AMBER,
        );
        expect([...new Set(amber)]).toEqual(["Ask Ari about these"]);
      });
    });
  }
}
