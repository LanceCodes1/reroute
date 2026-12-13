import { expect, test, type Page } from "@playwright/test";

// Compare mid widths (Lance, Dec 13): at 1024-1280 the three top boxes are narrow. Names must wrap above their numbers
// (never overlap the "X of Y (N%)" line or the people), and pay text must wrap (never cut off at the card edge).
// Measured on the real text (DOM ranges), because overflowing text doesn't widen its element's box. Read only.
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const boxes = (page: Page) => main(page).locator("[role=group][aria-labelledby^=dash-]");
const isDark = (page: Page) => page.evaluate(() => document.documentElement.classList.contains("dark"));
const toggle = (page: Page) => page.getByRole("banner").getByRole("button", { name: /^(Dark mode|Light mode)$/ });
async function switchTo(page: Page, mode: "dark" | "light") {
  await expect(async () => {
    if ((await isDark(page)) !== (mode === "dark")) await toggle(page).click();
    expect(await isDark(page)).toBe(mode === "dark");
  }).toPass({ timeout: 10_000 });
}

type Problem = string;
// For each box: every text run and the people row, as rectangles per line item; report overlaps between parts of the
// box (within a row or across rows), anything past the box's inner edges, and (mid widths) a name not above its numbers.
async function problems(page: Page, stacked: boolean): Promise<Problem[]> {
  return boxes(page).evaluateAll((groups, stacked) => {
    const out: string[] = [];
    const R = (r: DOMRect) => ({ l: r.left, r: r.right, t: r.top, b: r.bottom });
    const overlap = (a: ReturnType<typeof R>, b: ReturnType<typeof R>) =>
      Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;
    for (const g of groups as HTMLElement[]) {
      const title = g.querySelector("h3")?.textContent ?? "?";
      const box = g.getBoundingClientRect();
      const cs = getComputedStyle(g);
      const inner = { l: box.left + parseFloat(cs.paddingLeft) - 1, r: box.right - parseFloat(cs.paddingRight) + 1 };
      const all: { what: string; row: number; rects: ReturnType<typeof R>[] }[] = [];
      for (const [i, li] of [...g.querySelectorAll("li")].entries()) {
        const parts: { what: string; rects: ReturnType<typeof R>[] }[] = [];
        // Text runs (not screen-reader-only words), one rect per rendered line of text.
        const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (!n.textContent?.trim() || (n.parentElement && n.parentElement.closest(".sr-only"))) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          parts.push({ what: `"${n.textContent.trim()}"`, rects: [...range.getClientRects()].filter((r) => r.width > 0).map(R) });
        }
        const people = li.querySelector("[data-people]");
        if (people) parts.push({ what: "people", rects: [...people.querySelectorAll("svg")].map((s) => R(s.getBoundingClientRect())) });
        for (const p of parts)
          for (const r of p.rects)
            if (r.l < inner.l || r.r > inner.r) out.push(`${title} row ${i + 1}: ${p.what} is cut off at the card edge`);
        all.push(...parts.map((p) => ({ ...p, row: i + 1 })));
        // Mid widths: the name sits wholly above its numbers (the name's last line ends before the figure starts).
        if (stacked) {
          const name = parts[0].rects, fig = li.querySelector(".num")!.getBoundingClientRect();
          if (Math.max(...name.map((r) => r.b)) > fig.top + 1) out.push(`${title} row ${i + 1}: the name is not above its numbers`);
          // Compact rows (Lance, Dec 13): the people sit left of the figure, on the same line.
          const ppl = li.querySelector("[data-people]")?.getBoundingClientRect();
          if (ppl && !(ppl.right <= fig.left + 1 && ppl.top < fig.bottom && ppl.bottom > fig.top))
            out.push(`${title} row ${i + 1}: the people are not beside the figure`);
        }
      }
      // Nothing touches anything else in the box, within a row or across rows.
      for (let a = 0; a < all.length; a++)
        for (let b = a + 1; b < all.length; b++)
          if (all[a].rects.some((x) => all[b].rects.some((y) => overlap(x, y))))
            out.push(`${title}: row ${all[a].row} ${all[a].what} overlaps row ${all[b].row} ${all[b].what}`);
      if (g.scrollWidth > g.clientWidth + 1) out.push(`${title}: scrolls sideways`);
    }
    return [...new Set(out)];
  }, stacked);
}

for (const width of [1024, 1180, 1280]) {
  for (const sidebar of ["open", "closed"] as const) {
    test(`Compare boxes at ${width} px, sidebar ${sidebar}: no text overlaps or is cut off, light and dark`, async ({ page }) => {
      if (sidebar === "closed") await page.addInitScript(() => window.localStorage.setItem("reroute.sidebar", "closed"));
      await page.setViewportSize({ width, height: 800 });
      await page.goto(TRIO);
      await expect(page.getByRole("button", { name: "Sidebar" })).toHaveAttribute("aria-expanded", sidebar === "open" ? "true" : "false");
      await expect(boxes(page)).toHaveCount(3);
      await page.evaluate(() => document.fonts.ready);
      for (const mode of ["light", "dark"] as const) {
        await switchTo(page, mode);
        expect(await problems(page, true), `${mode} mode`).toEqual([]);
      }
    });
  }
}

// No change at the ends: at 390 and 1440 the same checks already pass, and the layout stays as it was.
for (const s of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`Compare boxes at ${s.width} px: no text overlaps or is cut off`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto(TRIO);
    await expect(boxes(page)).toHaveCount(3);
    await page.evaluate(() => document.fonts.ready);
    expect(await problems(page, false)).toEqual([]);
    // Unchanged layout: in Where it led each figure sits beside its name (same line), as before.
    for (const li of await boxes(page).nth(1).locator("li").all()) {
      const name = (await li.locator("span").first().boundingBox())!;
      const fig = (await li.locator(".num").boundingBox())!;
      expect(fig.y).toBeLessThan(name.y + name.height);
      expect(fig.x).toBeGreaterThan(name.x + name.width - 1);
    }
  });
}
