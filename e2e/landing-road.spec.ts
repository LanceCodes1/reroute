import { expect, test, type Page } from "@playwright/test";

// U41 item 1, THE ROAD. No Ari, no sign-in, no database writes. Visible-only matches (the shell can hold a hidden copy).
const STOPS = [
  ["Browse", "/programs"],
  ["Compare", "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support"],
  // Changed Dec 8, 2026 (Lance: point every landing Ask Ari link to /ari; Ask Ari link checks approved).
  ["Ask Ari", "/ari"],
  ["Choose your route", "/stack"],
] as const;

const road = (page: Page) => page.locator("[data-road]").filter({ visible: true });
// Through the visible SVG: the phone line is perfectly straight, so the path itself has a zero-width box.
const line = (page: Page) => road(page).locator("svg").filter({ visible: true }).locator("path[data-road-line]");
const stops = (page: Page) => road(page).locator("a[data-lit]");
// How much of the visible line is drawn (Motion's pathLength sets stroke-dasharray "drawn 1"; none = all).
const drawn = (page: Page) =>
  line(page).evaluate((p) => {
    const d = getComputedStyle(p).strokeDasharray;
    return d === "none" ? 1 : parseFloat(d.split(/[ ,]+/)[0]);
  });
const lit = (page: Page) => stops(page).evaluateAll((els) => els.map((e) => e.getAttribute("data-lit")));
// Scroll so the road's top sits at `fraction` of the screen height (1 = just below the screen, negative = above).
async function roadTopAt(page: Page, fraction: number) {
  await road(page).evaluate((r, f) => window.scrollTo({ top: r.getBoundingClientRect().top + window.scrollY - window.innerHeight * f, behavior: "instant" }), fraction);
  await page.waitForTimeout(300);
}
async function ready(page: Page) {
  await page.goto("/");
  await expect(road(page)).toHaveCount(1);
  await page.waitForTimeout(800); // hydrated
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test.describe(`${viewport.width} px`, () => {
    test.use({ viewport });

    test("the line draws as you scroll, each stop lights when the line arrives, and scrolling up reverses it", async ({ page }) => {
      await ready(page);
      await roadTopAt(page, 1); // the road is just below the screen
      expect(await drawn(page)).toBeLessThan(0.05);
      expect(await lit(page)).toEqual(["false", "false", "false", "false"]);
      await roadTopAt(page, -2); // well past it
      expect(await drawn(page)).toBeGreaterThan(0.99);
      expect(await lit(page)).toEqual(["true", "true", "true", "true"]);
      // Partway: some lit, the rest not, in order.
      await roadTopAt(page, 0.35);
      const mid = await lit(page);
      const n = mid.filter((x) => x === "true").length;
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThan(4);
      expect(mid).toEqual(mid.map((_, i) => (i < n ? "true" : "false")));
      // Back up: it reverses.
      await roadTopAt(page, 1);
      expect(await drawn(page)).toBeLessThan(0.05);
      expect(await lit(page)).toEqual(["false", "false", "false", "false"]);
    });

    test("lit is a filled shape, not color alone: the solid disc shows only when lit", async ({ page }) => {
      await ready(page);
      await roadTopAt(page, 1);
      const fill = (i: number) => stops(page).nth(i).locator("[data-stop-fill]").evaluate((e) => parseFloat(getComputedStyle(e).opacity));
      const ring = (i: number) => stops(page).nth(i).locator("[data-stop-ring]").evaluate((e) => getComputedStyle(e).borderStyle);
      expect(await fill(0)).toBe(0);
      expect(await ring(0)).toBe("solid");
      await roadTopAt(page, -2);
      await page.waitForTimeout(300);
      expect(await fill(0)).toBe(1);
    });

    test("every stop is a working link before it lights up", async ({ page }) => {
      await ready(page);
      await expect(stops(page)).toHaveCount(4);
      for (const [i, [label, href]] of STOPS.entries()) {
        await expect(stops(page).nth(i)).toHaveAttribute("href", href);
        await expect(stops(page).nth(i)).toContainText(label);
        expect((await stops(page).nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await roadTopAt(page, 1);
      expect(await lit(page)).toEqual(["false", "false", "false", "false"]);
      await stops(page).nth(0).click();
      await expect(page).toHaveURL(/\/programs$/);
    });

    test("no sideways scroll, no scroll snap", async ({ page }) => {
      await ready(page);
      for (const f of [1, 0.4, -1]) {
        await roadTopAt(page, f);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      }
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType)).toBe("none");
    });
  });
}

test("phones get the simple line down the left side; wide screens the winding one", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  const phone = (await road(page).locator("svg").filter({ visible: true }).boundingBox())!;
  expect(phone.x).toBeLessThan(80);
  expect(phone.width).toBeLessThanOrEqual(56);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(300);
  const wide = (await road(page).locator("svg").filter({ visible: true }).boundingBox())!;
  expect(wide.x).toBeGreaterThan(300); // in the middle, between the stops
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });

  test("the whole road is drawn and every stop is lit, at any scroll position", async ({ page }) => {
    await ready(page);
    for (const f of [1, 0.4, -1]) {
      await roadTopAt(page, f);
      expect(await drawn(page)).toBe(1);
      expect(await lit(page)).toEqual(["true", "true", "true", "true"]);
    }
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  test("the full line, all four stops lit and every link are there", async ({ page }) => {
    await page.goto("/");
    await expect(road(page)).toHaveCount(1);
    expect(await drawn(page)).toBe(1);
    expect(await lit(page)).toEqual(["true", "true", "true", "true"]);
    for (const [i, [, href]] of STOPS.entries()) await expect(stops(page).nth(i)).toHaveAttribute("href", href);
  });
});

// React itself registers passive touch and wheel listeners at its root (its event system); passive listeners can't block
// or slow scrolling. Any listener that could (not passive) is the hijacking we rule out. Our own code adds none at all
// (landingRoad.test.ts checks the source).
test("no wheel or touch listener can block scrolling (scrolling is never hijacked), and no public Admin link", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __listeners: string[] };
    w.__listeners = [];
    const orig = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, listener: unknown, options?: unknown) {
      const passive = typeof options === "object" && options !== null && (options as { passive?: boolean }).passive === true;
      // Playwright's own injected script adds one (its click-target check); that's the test tool, not the page.
      // Changed Dec 8, 2026 (Lance approved): Vercel's preview-only feedback toolbar (/_next-live/feedback) adds some too;
      // it never loads in production and isn't our page, so it is ignored as well. Nothing else is.
      const stack = new Error().stack ?? "";
      const fromTestTool = stack.includes("InjectedScript") || stack.includes("/_next-live/feedback/");
      if (/^(wheel|mousewheel|touchstart|touchmove)$/.test(type) && !passive && !fromTestTool) w.__listeners.push(type);
      return (orig as (...a: unknown[]) => void).call(this, type, listener, options);
    } as typeof orig;
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  await roadTopAt(page, 0.3);
  expect(await page.evaluate(() => (window as unknown as { __listeners: string[] }).__listeners)).toEqual([]);
  await expect(page.locator("footer").getByRole("link", { name: /Navigator|Admin/ })).toHaveCount(0);
});
