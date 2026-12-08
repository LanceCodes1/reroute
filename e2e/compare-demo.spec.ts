import { expect, test, type Page } from "@playwright/test";

// U32 Compare demo-ready on a projector (layout and text size only; no Ari call, no database writes).
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
// The three programs with the longest names in the sample data.
const LONGEST = "/compare?ids=prog-credible-messenger,prog-sparks-electrical,prog-ev-charger";

const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

// U32 follow-up (Lance, Dec 7): projector zoom. 1164×727 = 1280×800 at 110%; 1024×640 = 125%, with the sidebar collapsed.
type Screen = { width: number; height: number; sidebar?: "closed" };
const SIZE_SCREENS: Screen[] = [
  { width: 390, height: 844 },
  { width: 1024, height: 640, sidebar: "closed" },
  { width: 1164, height: 727 },
  { width: 1280, height: 800 },
];
const PROJECTOR_SCREENS = SIZE_SCREENS.filter((s) => s.width >= 1024);
const screenName = (s: Screen) => `${s.width}×${s.height}${s.sidebar ? " (sidebar collapsed)" : ""}`;

async function openAt(page: Page, screen: Screen, url: string) {
  if (screen.sidebar) {
    const state = screen.sidebar;
    await page.addInitScript((v) => window.localStorage.setItem("reroute.sidebar", v), state); // AppShell's stored state
  }
  await page.setViewportSize({ width: screen.width, height: screen.height });
  await page.goto(url);
  // The sidebar renders open on the server and collapses after hydration: wait for that before measuring.
  if (screen.sidebar) await expect(page.getByRole("button", { name: "Sidebar" })).toHaveAttribute("aria-expanded", "false");
}

type ChartText = { text: string; kind: "axis" | "name" | "other"; px: number };
type ChartCheck = { texts: ChartText[]; overlaps: string[]; outside: string[]; badgeOverflow: string[]; pageScrollsSideways: boolean };

// Measures every chart label as it shows on screen (font size × the SVG's current scale), plus overlaps and clipping.
async function measureChart(page: Page): Promise<ChartCheck> {
  const svg = page.locator("main svg[role=group]").filter({ visible: true });
  await expect(svg).toHaveCount(1);
  return svg.evaluate((el) => {
    const s = el as SVGSVGElement;
    const scale = s.getScreenCTM()!.a;
    const box = s.getBoundingClientRect();
    const all = [...s.querySelectorAll("text")].filter((t) => t.getBBox().width > 0);
    const kindOf = (t: SVGTextElement): ChartText["kind"] => {
      if (t.querySelector("tspan")) return "name"; // path names are the only multi-line labels
      const s = (t.textContent ?? "").trim();
      return /^\$[\d,.]+[KkMm]?$|^\d{1,2}$|^Year \d$/.test(s) ? "axis" : "other";
    };
    const texts = all.map((t) => ({ text: (t.textContent ?? "").trim(), kind: kindOf(t), px: parseFloat(getComputedStyle(t).fontSize) * scale }));
    const rects = all.map((t) => t.getBoundingClientRect());
    const overlaps: string[] = [];
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 0.5 && h > 0.5) overlaps.push(`"${texts[i].text}" × "${texts[j].text}"`);
      }
    }
    const outside = rects
      .map((r, i) => (r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.top < box.top - 0.5 || r.bottom > box.bottom + 0.5 ? texts[i].text : null))
      .filter((v): v is string => v !== null);
    // Effort badges: the outlined pill must hold its whole word.
    const badgeOverflow: string[] = [];
    for (const t of all) {
      const pill = t.previousElementSibling;
      if (pill?.tagName !== "rect" || !pill.hasAttribute("stroke")) continue;
      const tr = t.getBoundingClientRect();
      const pr = pill.getBoundingClientRect();
      if (tr.left < pr.left || tr.right > pr.right) badgeOverflow.push((t.textContent ?? "").trim());
    }
    return { texts, overlaps, outside, badgeOverflow, pageScrollsSideways: document.documentElement.scrollWidth > window.innerWidth };
  });
}

const SETS = [["demo trio", TRIO], ["longest names", LONGEST]] as const;

for (const screen of SIZE_SCREENS) {
  for (const [label, url] of SETS) {
    test(`chart labels display at 12 px+ (axis numbers and path names 13 px+, none over 16 px), no overlap or clipping: ${label} at ${screenName(screen)}`, async ({ page }) => {
      await openAt(page, screen, url);
      const m = await measureChart(page);
      const names = m.texts.filter((t) => t.kind === "name");
      const axis = m.texts.filter((t) => t.kind === "axis");
      expect(names.length, "one name label per path").toBe(3);
      expect(axis.length, "money and month labels").toBeGreaterThan(10);
      const tooSmall = m.texts.filter((t) => t.px < (t.kind === "other" ? 12 : 13)).map((t) => `${t.text} (${t.px.toFixed(1)} px)`);
      expect(tooSmall).toEqual([]);
      // Lance approved chart labels above 14 px on wide screens, up to 16 px (DESIGN-SYSTEM 2).
      const tooBig = m.texts.filter((t) => t.px > 16).map((t) => `${t.text} (${t.px.toFixed(1)} px)`);
      expect(tooBig).toEqual([]);
      expect(m.overlaps).toEqual([]);
      expect(m.outside).toEqual([]);
      expect(m.badgeOverflow).toEqual([]);
      expect(m.pageScrollsSideways).toBe(false);
      // Names are never cut short with an ellipsis.
      expect(names.filter((t) => t.text.includes("…"))).toEqual([]);
    });
  }
}

for (const screen of PROJECTOR_SCREENS) {
  for (const [label, url] of SETS) {
    test(`no sideways scroll inside the chart, path names fully in view: ${label} at ${screenName(screen)}`, async ({ page }) => {
      await openAt(page, screen, url);
      const region = page.getByRole("region", { name: /Earnings projection chart/ }).filter({ visible: true });
      await expect(region).toHaveCount(1);
      const r = await region.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const names = [...el.querySelectorAll("svg text")].filter((t) => t.querySelector("tspan"));
        const hidden = names
          .map((t) => ({ t: (t.textContent ?? "").trim(), b: t.getBoundingClientRect() }))
          .filter(({ b }) => b.left < box.left - 0.5 || b.right > box.right + 0.5)
          .map(({ t }) => t);
        return { scrolls: el.scrollWidth > el.clientWidth + 1, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, names: names.length, hidden };
      });
      expect(r.scrolls, `chart box ${r.clientWidth} px, chart ${r.scrollWidth} px`).toBe(false);
      expect(r.names).toBe(3);
      expect(r.hidden).toEqual([]);
    });
  }
}

test("first screen at 1280×800: one header row, chips on one row, Path Builder title and 200 px of chart without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(TRIO);
  const back = page.getByRole("link", { name: "← All programs" }).filter({ visible: true }).first();
  const comparing = page.getByText("Comparing 3 programs", { exact: true }).filter({ visible: true });
  const b = (await back.boundingBox())!;
  const c = (await comparing.boundingBox())!;
  expect(Math.abs(b.y + b.height / 2 - (c.y + c.height / 2)), "back link and 'Comparing 3 programs' share a line").toBeLessThan(12);
  expect(b.height).toBeGreaterThanOrEqual(44);

  const chips = page.locator("section[aria-labelledby=comparing-title] li").filter({ visible: true });
  await expect(chips).toHaveCount(3);
  const tops = await chips.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(Math.max(...tops) - Math.min(...tops), "all three chips on one row").toBeLessThanOrEqual(2);
  for (const name of ["CashOut Crew", "Overnight Resident Aide", "Peer Support Specialist Scholarship"]) {
    await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeInViewport({ ratio: 1 });
    const remove = (await page.getByRole("link", { name: `Remove ${name}` }).boundingBox())!;
    expect(remove.height).toBeGreaterThanOrEqual(44);
    expect(remove.width).toBeGreaterThanOrEqual(44);
  }

  await expect(page.getByRole("heading", { level: 2, name: "Path Builder" })).toBeInViewport({ ratio: 1 });
  const chartTop = await page.locator("main svg[role=group]").filter({ visible: true }).evaluate((e) => e.getBoundingClientRect().top);
  expect(800 - chartTop, "px of chart showing on the first screen").toBeGreaterThanOrEqual(200);
});

async function tabTo(page: Page, name: string) {
  await page.waitForTimeout(600); // let the page hydrate, so Tab goes to the real controls
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    const text = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "");
    if (text === name) return;
  }
  throw new Error(`Tab never reached "${name}"`);
}

// U39 (Lance approved): "Jump to Ari" became "Ask Ari about these", a link to /ari with the same programs. The checks
// that it is reachable by keyboard, works with Reduce Motion, and lands with Ask Ari in view still hold.
const ARI_TRIO = "/ari?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const askAriHeadingInView = (page: Page) =>
  page.getByRole("heading", { level: 1, name: "Ask Ari", exact: true }).filter({ visible: true }).evaluate((e) => {
    const r = e.getBoundingClientRect();
    const nav = [...document.querySelectorAll("nav")].find((n) => getComputedStyle(n).position === "fixed" && n.checkVisibility());
    const bottom = nav ? nav.getBoundingClientRect().top : window.innerHeight;
    return r.top >= 0 && r.bottom <= bottom;
  });

for (const viewport of VIEWPORTS) {
  test(`Ask Ari about these by keyboard opens Ask Ari for the same programs, heading in view (${viewport.width})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(TRIO);
    await tabTo(page, "Ask Ari about these");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${ARI_TRIO.replace("?", "\\?")}$`));
    await expect.poll(() => askAriHeadingInView(page)).toBe(true);
  });
}

test("Ask Ari about these with Reduce Motion: on the first screen, and Ask Ari is in view at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(TRIO);
  await tabTo(page, "Ask Ari about these");
  await expect(page.getByRole("link", { name: "Ask Ari about these" }).filter({ visible: true })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${ARI_TRIO.replace("?", "\\?")}$`));
  await page.getByRole("heading", { level: 1, name: "Ask Ari", exact: true }).filter({ visible: true }).waitFor();
  expect(await askAriHeadingInView(page)).toBe(true);
});
