import { expect, test, type Page } from "@playwright/test";

// U35 demo polish (layout and motion only; no Ari call, no database writes). Matches are visible-only:
// Next keeps a hidden copy of earlier pages.
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";

type Screen = { width: number; height: number; sidebar?: "closed" };
const name = (s: Screen) => `${s.width}×${s.height}${s.sidebar ? " (sidebar collapsed)" : ""}`;

async function openAt(page: Page, screen: Screen, url: string) {
  if (screen.sidebar) await page.addInitScript((v) => window.localStorage.setItem("reroute.sidebar", v), screen.sidebar);
  await page.setViewportSize({ width: screen.width, height: screen.height });
  await page.goto(url);
  if (screen.sidebar) await expect(page.getByRole("button", { name: "Sidebar" })).toHaveAttribute("aria-expanded", "false");
}

// Records when an attribute inside the chart's SVG changes (Motion writes style/attributes every frame while animating).
// Attributes only: the streamed HTML adding nodes is page load, not animation.
async function watchChart(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __chartTimes: number[] };
    w.__chartTimes = [];
    new MutationObserver((list) => {
      if (list.some((m) => (m.target as Element).closest?.("svg[role=group]"))) w.__chartTimes.push(performance.now());
    }).observe(document, { subtree: true, attributes: true });
  });
}
const chartTimes = (page: Page) => page.evaluate(() => (window as unknown as { __chartTimes: number[] }).__chartTimes);

test("Path Builder: the whole chart reveal, every line included, finishes within 600 ms", async ({ page }) => {
  await watchChart(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(TRIO);
  await expect(page.locator("main svg[role=group]").filter({ visible: true })).toHaveCount(1);
  await page.waitForTimeout(2500); // long after any reveal could end
  const times = await chartTimes(page);
  expect(times.length, "the chart animated").toBeGreaterThan(5);
  // From the first frame of the reveal to the last change, plus one frame of slack.
  expect(times.at(-1)! - times[0], "reveal length in ms").toBeLessThanOrEqual(600 + 50);
});

test("Path Builder with Reduce Motion: instant, no animation frames", async ({ page }) => {
  await watchChart(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(TRIO);
  await expect(page.locator("main svg[role=group]").filter({ visible: true })).toHaveCount(1);
  await page.waitForTimeout(1500);
  const times = await chartTimes(page);
  expect(times.length === 0 || times.at(-1)! - times[0] <= 50, `changes over ${times.length ? times.at(-1)! - times[0] : 0} ms`).toBe(true);
});

// U35 item 2: the demo trio's chart is on the first screen. Changed Dec 8, 2026 (U49, Lance approved; reason: "I chose
// numbers first"): the three boxes above the chart now list every program, so the goals are 200 px of chart at 1280×800
// (was 300) and, at 1024×640 with the sidebar closed, all three boxes fully visible plus the Path Builder title (was 120 px
// of chart). The checks of the old three summary cards now check the new boxes, with the same readable sizes.
const boxes = (page: Page) => page.locator("main [role=group][aria-labelledby^=dash-]").filter({ visible: true });
async function boxesReadable(page: Page) {
  await expect(boxes(page)).toHaveCount(3);
  await expect(boxes(page).locator("h3")).toHaveText(["Pay now", "Where it led", "Projected Year 1"]);
  for (const box of await boxes(page).all()) {
    await expect(box.locator("li")).toHaveCount(3);
    await expect(box.locator("li").first()).toContainText("CashOut Crew");
  }
  await expect(boxes(page).nth(2).locator("li").nth(1)).toContainText("Overnight Resident Aide (if hired)");
  // DESIGN-SYSTEM 2: 14 px labels (names), 16 px+ figures.
  const sizes = await boxes(page).evaluateAll((els) =>
    els.flatMap((e) =>
      [...e.querySelectorAll("li")].map((li) => [
        parseFloat(getComputedStyle(li.firstElementChild!).fontSize),
        parseFloat(getComputedStyle(li.querySelector(".num")!).fontSize),
      ]),
    ),
  );
  for (const [label, figure] of sizes) {
    expect(label).toBeGreaterThanOrEqual(14);
    expect(figure).toBeGreaterThanOrEqual(16);
  }
}

test("Compare demo trio: at least 200 px of chart on the first screen at 1280×800, boxes readable", async ({ page }) => {
  await openAt(page, { width: 1280, height: 800 }, TRIO);
  const svg = page.locator("main svg[role=group]").filter({ visible: true });
  await expect(svg).toHaveCount(1);
  const top = await svg.evaluate((e) => e.getBoundingClientRect().top);
  expect(800 - top, "px of chart showing").toBeGreaterThanOrEqual(200);
  await boxesReadable(page);
});

test("Compare demo trio at 1024×640 (sidebar collapsed): the Path Builder title and all three boxes fully on the first screen", async ({ page }) => {
  await openAt(page, { width: 1024, height: 640, sidebar: "closed" }, TRIO);
  await expect(page.getByRole("heading", { level: 2, name: "Path Builder" }).filter({ visible: true })).toBeInViewport({ ratio: 1 });
  await expect(boxes(page)).toHaveCount(3);
  for (const box of await boxes(page).all()) await expect(box).toBeInViewport({ ratio: 1 });
  await boxesReadable(page);
});

// U35 item 4: chip org names wrap (up to 2 lines) instead of being cut off with "…".
for (const screen of [{ width: 390, height: 844 }, { width: 1024, height: 640, sidebar: "closed" as const }, { width: 1280, height: 800 }]) {
  test(`Compare chips: org names are never cut off, at most 2 lines, at ${name(screen)}`, async ({ page }) => {
    await openAt(page, screen, TRIO);
    const chips = page.locator("section[aria-labelledby=comparing-title] li").filter({ visible: true });
    await expect(chips).toHaveCount(3);
    const orgs = await chips.evaluateAll((els) =>
      els.map((li) => {
        const o = li.querySelector("h2 + p") as HTMLElement;
        const lh = parseFloat(getComputedStyle(o).lineHeight);
        return {
          text: o.textContent,
          cut: o.scrollWidth > o.clientWidth + 1 || o.scrollHeight > o.clientHeight + 1 || getComputedStyle(o).textOverflow === "ellipsis",
          lines: Math.round(o.getBoundingClientRect().height / lh),
        };
      }),
    );
    expect(orgs.map((o) => o.text)).toEqual(["Westbrook Community Partners", "Hollow Oak Supportive Housing", "Riverbend Recovery Institute"]);
    for (const o of orgs) {
      expect(o.cut, `${o.text} is cut off`).toBe(false);
      expect(o.lines, `${o.text} lines`).toBeLessThanOrEqual(2);
    }
    for (const n of ["CashOut Crew", "Overnight Resident Aide", "Peer Support Specialist Scholarship"]) {
      const r = (await page.getByRole("link", { name: `Remove ${n}` }).filter({ visible: true }).boundingBox())!;
      expect(r.height).toBeGreaterThanOrEqual(44);
    }
  });
}

// U35 item 5: each road's month bars on the first screen: all of them at 1280×800, at least the top half at 1024×640.
// Before U35 both already held, but at 1024×640 the bars themselves sat in the bottom half (the top half is the shared
// scale's headroom and the pins), below the fold; so 1024×640 is held to the whole bars area too.
const ROUTE_GOALS: [Screen, "all" | "top half"][] = [
  [{ width: 1280, height: 800 }, "all"],
  [{ width: 1024, height: 640, sidebar: "closed" }, "top half"],
  [{ width: 1024, height: 640, sidebar: "closed" }, "all"],
];
for (const [screen, goal] of ROUTE_GOALS) {
  test(`Routes: ${goal} of the month bars on the first screen for all 3 roads at ${name(screen)}, tabs 44 px+`, async ({ page }) => {
    await openAt(page, screen, "/routes");
    const tabs = page.getByRole("tab").filter({ visible: true });
    await expect(tabs).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      await expect(async () => {
        await tabs.nth(i).click();
        await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true", { timeout: 500 });
      }).toPass();
      expect((await tabs.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const bars = page.getByRole("tabpanel").filter({ visible: true }).locator("figure > div[aria-hidden=true]");
      const b = await bars.evaluate((e) => {
        const r = e.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom };
      });
      expect(b.top, "bars start on screen").toBeGreaterThanOrEqual(0);
      const mustShow = goal === "all" ? b.bottom : b.top + (b.bottom - b.top) / 2;
      expect(mustShow, `bars ${Math.round(b.top)}–${Math.round(b.bottom)}`).toBeLessThanOrEqual(screen.height);
    }
  });
}
