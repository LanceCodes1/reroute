import { expect, test, type Page } from "@playwright/test";

// Gray percentages (Lance, Dec 13): wherever "X of Y (N%)" shows, "X of Y" stays dark and bold and " (N%)" is normal
// weight in the muted color, and still meets AA (4.5:1) on its card. The whole text stays inside .num. Read only.
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const led = (page: Page) =>
  page.locator("main").filter({ visible: true }).getByRole("group", { name: "Where it led", exact: true });

for (const theme of ["light", "dark"] as const) {
  for (const s of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]) {
    test(`${theme} at ${s.width}: the percent is muted, not bold, and meets AA; the count stays bold`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize(s);
      await page.goto(TRIO);
      const toggle = page.getByRole("banner").getByRole("button", { name: /^(Dark mode|Light mode)$/ });
      await expect(async () => {
        const dark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
        if (dark !== (theme === "dark")) await toggle.click();
        expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(theme === "dark");
      }).toPass({ timeout: 10_000 });

      const nums = led(page).locator("li .num");
      await expect(nums).toHaveText([/^2 of 11 \(18%\)$/, /^6 of 7 \(86%\)$/, /^7 of 8 \(88%\)$/]);
      const rows = await nums.evaluateAll((els) => {
        const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const px = (css: string) => {
          c.clearRect(0, 0, 1, 1);
          c.fillStyle = css;
          c.fillRect(0, 0, 1, 1);
          return [...c.getImageData(0, 0, 1, 1).data];
        };
        const bgOf = (el: Element | null): number[] => {
          for (; el; el = el.parentElement) {
            const v = px(getComputedStyle(el).backgroundColor);
            if (v[3] > 0) return v;
          }
          return px("white");
        };
        const lum = ([r, g, b]: number[]) => {
          const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const ratio = (a: number[], b: number[]) => {
          const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
          return (x + 0.05) / (y + 0.05);
        };
        const muted = px(getComputedStyle(document.body).getPropertyValue("--muted-foreground").trim() || "gray");
        return els.map((num) => {
          const pct = num.querySelector("[data-percent]");
          const cs = getComputedStyle(num);
          const bg = bgOf(num);
          return {
            pctText: pct?.textContent ?? null,
            countWeight: Number(cs.fontWeight),
            countRatio: ratio(px(cs.color), bg),
            pctWeight: pct ? Number(getComputedStyle(pct).fontWeight) : null,
            pctIsMuted: pct ? px(getComputedStyle(pct).color).slice(0, 3).join() === muted.slice(0, 3).join() : false,
            pctRatio: pct ? ratio(px(getComputedStyle(pct).color), bg) : 0,
          };
        });
      });
      expect(rows.map((r) => r.pctText)).toEqual([" (18%)", " (86%)", " (88%)"]);
      for (const r of rows) {
        expect(r.countWeight, "X of Y stays bold").toBeGreaterThanOrEqual(700);
        expect(r.countRatio, "X of Y contrast").toBeGreaterThanOrEqual(4.5);
        expect(r.pctWeight, "the percent is normal weight").toBe(400);
        expect(r.pctIsMuted, "the percent uses the muted color").toBe(true);
        expect(r.pctRatio, "the percent meets AA").toBeGreaterThanOrEqual(4.5);
      }
    });
  }
}
