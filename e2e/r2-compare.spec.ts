import { expect, test, type Page } from "@playwright/test";
import { contrastFailures } from "./helpers/contrast";

// Round 2, part B (Lance, Dec 8): Compare polish. Same numbers, words and chart colors; no ranking, percent or
// red/green. Read only: no Ari call, no sign-in, no database writes. Visible-only matches.
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const HIDDEN_PAIR = "/compare?ids=prog-next-level-tech,prog-gold-coast-solar";
const NAMES = ["CashOut Crew", "Overnight Resident Aide", "Peer Support Specialist Scholarship"];
const FOLD = "Program details: pay, length, who verified";
const SCREENS = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const led = (page: Page) => main(page).getByRole("group", { name: "Where it led", exact: true });
const chart = (page: Page) => main(page).locator("svg[role=group]");
const fold = (page: Page) => main(page).locator("details[data-program-details]");

async function open(page: Page, size: { width: number; height: number }, theme?: "light" | "dark", url = TRIO) {
  if (theme) await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
  await page.setViewportSize(size);
  await page.goto(url);
  await expect(chart(page)).toHaveCount(1);
  await page.waitForTimeout(900); // the chart's reveal (600 ms max) has finished
}

for (const s of SCREENS) {
  test(`at ${s.width}: more room under Ask Ari / Stack these; Remove is small and quiet, still 44 px with a clear name`, async ({ page }) => {
    await open(page, s);
    const pill = main(page).getByRole("link", { name: "Stack these" }).locator("span").first();
    const chips = main(page).locator("section[aria-labelledby=comparing-title] ul");
    const gap = (await chips.boundingBox())!.y - ((await pill.boundingBox())!.y + (await pill.boundingBox())!.height);
    expect(gap, "space between the buttons and the chips").toBeGreaterThanOrEqual(16);
    for (const name of NAMES) {
      const remove = main(page).getByRole("link", { name: `Remove ${name}`, exact: true });
      await expect(remove).toHaveText("Remove");
      await expect(remove.locator("svg")).toHaveCount(1);
      const r = (await remove.boundingBox())!;
      expect(r.height).toBeGreaterThanOrEqual(44);
      expect(r.width).toBeGreaterThanOrEqual(44);
      const look = await remove.evaluate((e) => {
        const probe = document.createElement("span");
        probe.className = "text-muted-foreground";
        e.parentElement!.appendChild(probe);
        const muted = getComputedStyle(probe).color;
        probe.remove();
        const c = getComputedStyle(e);
        return { color: c.color, muted, weight: Number(c.fontWeight), size: parseFloat(c.fontSize) };
      });
      expect(look.color, "muted").toBe(look.muted);
      expect(look.weight).toBeLessThan(600);
      expect(look.size).toBeLessThanOrEqual(14);
    }
  });

  test(`at ${s.width}: Where it led draws one person per counted report, filled in the chart color for a job; words for screen readers`, async ({ page }) => {
    await open(page, s);
    await expect(led(page)).toContainText("Each person is one report with a known answer.");
    const rows = led(page).locator("li");
    const want = [
      [2, 11, "var(--path-1)"],
      [6, 7, "var(--path-2)"],
      [7, 8, "var(--path-3)"],
    ] as const;
    for (const [i, [x, y, color]] of want.entries()) {
      const people = rows.nth(i).locator("[data-people]");
      await expect(people).toHaveAttribute("aria-hidden", "true");
      await expect(people.locator("svg")).toHaveCount(y);
      await expect(people.locator("svg[data-filled=true]")).toHaveCount(x);
      const paints = await people.locator("svg").evaluateAll((els) => els.map((e) => [e.dataset.filled, e.querySelector("path")!.getAttribute("fill"), e.querySelector("path")!.getAttribute("stroke")]));
      // Filled first, then empty outlines, all in that program's chart color (never red or green).
      expect(paints).toEqual([...Array(x).fill(["true", color, color]), ...Array(y - x).fill(["false", "none", color])]);
      const fig = (await rows.nth(i).locator(".num").boundingBox())!;
      const ppl = (await people.boundingBox())!;
      if (s.width >= 768 && s.width < 1440) {
        // Changed Dec 13 (Lance chose "compact rows" for a-compare-mid; logged in docs/logs/compare-mid.md): at mid widths
        // the name sits above, and the people sit left of the figure on the same line, so the chart keeps its room.
        expect(ppl.x + ppl.width).toBeLessThanOrEqual(fig.x + 1);
        expect(ppl.y).toBeLessThan(fig.y + fig.height);
        expect(ppl.y + ppl.height).toBeGreaterThan(fig.y);
      } else {
        // Under the figure, inside the same line.
        expect(ppl.y).toBeGreaterThanOrEqual(fig.y + fig.height - 2);
      }
      // Screen readers get the words.
      await expect(rows.nth(i)).toContainText(`${x} of ${y}`);
      await expect(rows.nth(i).locator(".sr-only")).toHaveText(" got a job within 90 days of leaving");
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("too few reports: no people, 'Not enough reports yet.'", async ({ page }) => {
  await open(page, { width: 1280, height: 800 }, undefined, HIDDEN_PAIR);
  const first = led(page).locator("li").first();
  await expect(first).toContainText("Not enough reports yet.");
  await expect(first.locator("[data-people]")).toHaveCount(0);
  await expect(led(page).locator("li").nth(1).locator("[data-people] svg")).toHaveCount(10);
});

test("chart: effort pills are tinted with their path's color, word kept; lighter gridlines; the hover note never covers the labels", async ({ page }) => {
  await open(page, { width: 1280, height: 800 });
  const pills = chart(page).locator("[data-effort-pill]");
  await expect(pills).toHaveCount(3);
  for (const [i, p] of (await pills.all()).entries()) {
    const tint = p.locator("[data-effort-tint]");
    await expect(tint).toHaveAttribute("fill", `var(--path-${i + 1})`);
    const op = Number(await tint.getAttribute("fill-opacity"));
    expect(op).toBeGreaterThan(0.08);
    expect(op).toBeLessThanOrEqual(0.2);
    await expect(p.locator("text")).toHaveText(/^(Light|Medium|Heavy|Not specified)$/);
  }
  const grid = await chart(page).locator("[data-gridline]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-gridline"), Number(e.getAttribute("stroke-opacity") ?? 1)]));
  expect(grid).toHaveLength(5);
  for (const [kind, op] of grid) expect(op, `${kind}`).toBe(kind === "base" ? 1 : 0.5);

  const labels = await chart(page).locator("[data-path-label]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
  expect(labels).toHaveLength(3);
  const markers = chart(page).locator("[data-stop-marker]");
  expect(await markers.count()).toBeGreaterThan(0);
  for (const m of await markers.all()) {
    await m.focus();
    const tip = page.getByRole("tooltip");
    await expect(tip).toBeVisible();
    const t = (await tip.boundingBox())!;
    for (const l of labels) {
      const overlap = t.x < l.x + l.width && t.x + t.width > l.x && t.y < l.y + l.height && t.y + t.height > l.y;
      expect(overlap, "the hover note covers a program label").toBe(false);
    }
  }
});

test(`the fold is "${FOLD}": a full-width bar with a chevron, closed; inside, one tile per program with its marker`, async ({ page }) => {
  await open(page, { width: 1280, height: 800 });
  const details = fold(page);
  const bar = details.locator("summary");
  await expect(bar).toHaveText(FOLD);
  await expect(bar.locator("svg")).toHaveCount(1);
  await expect(details).not.toHaveAttribute("open", /.*/);
  const [b, d] = [(await bar.boundingBox())!, (await details.boundingBox())!];
  expect(b.width).toBeGreaterThanOrEqual(d.width - 4);
  expect(await bar.evaluate((e) => getComputedStyle(e).listStyleType)).toBe("none");
  // No new motion: the chevron turns instantly.
  expect(await bar.locator("svg").evaluate((e) => getComputedStyle(e).transitionDuration)).toBe("0s");
  await bar.click();
  const tiles = details.locator("[data-program-tile]");
  await expect(tiles).toHaveCount(3);
  for (const [i, name] of NAMES.entries()) {
    const tile = tiles.nth(i);
    await expect(tile.getByRole("heading", { level: 3 })).toContainText(name);
    expect(await tile.locator("h3 svg :is(circle, rect, polygon)").getAttribute("fill")).toBe(`var(--path-${i + 1})`);
    await expect(tile.locator("dt")).toHaveText(["Pay", "Where it led", "Verified by", "Duration", "Area", "Effort"]);
  }
  await expect(tiles.first()).toContainText("2 of 11 got a job within 90 days of leaving");
  await expect(tiles.first()).toContainText("Most recent exit: Jul 2026");
  await expect(tiles.first()).toContainText(/hrs\/week/);
  // Tiles share one row at 1280.
  const tops = await tiles.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  const text = await details.textContent();
  expect(text).not.toMatch(/%|best|winner|#1/i);
});

for (const theme of ["light", "dark"] as const) {
  for (const s of SCREENS) {
    test(`${theme} at ${s.width}: chips, the Where it led people, the effort pills and the open fold meet AA`, async ({ page }) => {
      await open(page, s, theme);
      expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(theme === "dark");
      await fold(page).locator("summary").click();
      const r = await contrastFailures(page, "main section[aria-labelledby=comparing-title] ul, main [role=group][aria-labelledby^=dash-], main details[data-program-details]");
      expect(r.perRoot, "chips, three boxes and the fold were all found and checked").toHaveLength(5);
      expect(Math.min(...r.perRoot)).toBeGreaterThan(0);
      expect(r.fails).toEqual([]);
      // Effort pills: the word against its tinted pill (the tint blended over the card).
      const pills = await chart(page).locator("[data-effort-pill]").evaluateAll((els) =>
        els.map((g) => {
          const c = document.createElement("canvas").getContext("2d")!;
          const px = (css: string) => {
            c.clearRect(0, 0, 1, 1);
            c.fillStyle = css;
            c.fillRect(0, 0, 1, 1);
            return [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)];
          };
          const tint = g.querySelector("[data-effort-tint]")!;
          const a = Number(tint.getAttribute("fill-opacity"));
          const card = px(getComputedStyle(g.querySelector("[data-effort-base]")!).fill);
          const col = px(getComputedStyle(tint).fill);
          const bg = card.map((v, i) => col[i] * a + v * (1 - a));
          const fg = px(getComputedStyle(g.querySelector("text")!).fill);
          const lum = ([r, gg, b]: number[]) => {
            const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
            return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b);
          };
          const [x, y] = [lum(fg), lum(bg)].sort((m, n) => n - m);
          return (x + 0.05) / (y + 0.05);
        }),
      );
      expect(pills).toHaveLength(3);
      for (const p of pills) expect(p).toBeGreaterThanOrEqual(4.5);
      // Reference screenshots only when asked (R2_SHOTS=1), so a normal run leaves the tree clean.
      if (process.env.R2_SHOTS) await page.screenshot({ path: `docs/design/references/r2-compare/compare-${theme}-${s.width}.png`, fullPage: true });
    });
  }
}
