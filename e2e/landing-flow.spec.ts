import { expect, test, type Page } from "@playwright/test";

// U41 rework (Lance, Dec 8): no blank gaps, a pinned solid top bar, flyers, Meet Ari, spring entrances, gentle drift.
// No Ari call, no sign-in, no database writes. Visible-only matches (the shell can hold a hidden copy while hydrating).
// Changed Dec 14, 2026 (a-video-embed, Lance approved: "the story video is on, so the landing and sidebar now include it"): the story video spot sits right below the hero now that its ID is set.
const ORDER = ["hero", "story", "flyers", "how", "ari", "start"];
const section = (page: Page, name: string) => page.locator(`[data-scene="${name}"]`).filter({ visible: true });
const bar = (page: Page) => page.locator("header").filter({ has: page.getByRole("link", { name: "Programs", exact: true }) }).first();
async function ready(page: Page) {
  await page.goto("/");
  await expect(section(page, "hero")).toHaveCount(1);
  await page.waitForTimeout(800); // hydrated
}
// Where each section's content starts and ends (its first and last child), in page coordinates.
const contentBoxes = (page: Page) =>
  page.evaluate((order) =>
    order.map((n) => {
      const s = [...document.querySelectorAll(`[data-scene="${n}"]`)].find((e) => (e as HTMLElement).offsetParent !== null)!;
      const c = s.querySelector("[data-scene-content]")!.getBoundingClientRect();
      const r = s.getBoundingClientRect();
      return { name: n, top: c.top + scrollY, bottom: c.bottom + scrollY, height: r.height };
    }),
  ORDER);

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test.describe(`${viewport.width} px`, () => {
    test.use({ viewport });

    test("no blank gaps: the hero is about 85% of the screen, and sections' content is at most 96 px apart", async ({ page }) => {
      await ready(page);
      const boxes = await contentBoxes(page);
      expect(boxes.map((b) => b.name)).toEqual(ORDER);
      // The pinned bar plus the hero fill about 85% of the screen.
      const hero = boxes[0].height + (await bar(page).boundingBox())!.height;
      expect(hero / viewport.height).toBeGreaterThan(0.8);
      expect(hero / viewport.height).toBeLessThanOrEqual(0.9);
      for (let i = 1; i < boxes.length; i++) {
        // From the end of one section's content to the start of the next one's (the hero's content is centred, so skip it).
        if (i > 1) expect(boxes[i].top - boxes[i - 1].bottom, `${boxes[i - 1].name} → ${boxes[i].name}`).toBeLessThanOrEqual(96 + 1);
      }
      // The next section peeks in under the hero.
      expect(boxes[1].top).toBeLessThan(viewport.height);
    });

    test("the top bar stays pinned and solid at every scroll position", async ({ page }) => {
      await ready(page);
      for (const y of [0, 600, 1500, 99999]) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        await page.waitForTimeout(150);
        const b = (await bar(page).boundingBox())!;
        expect(b.y, `at ${y}`).toBe(0);
        const bg = await bar(page).evaluate((e) => getComputedStyle(e).backgroundColor);
        expect(bg).not.toMatch(/rgba\(.*,\s*0(\.\d+)?\)$/); // fully opaque
      }
    });

    test("nothing hides under the top bar: keyboard focus and #anchors land below it", async ({ page }) => {
      await ready(page);
      const barBottom = (await bar(page).boundingBox())!.height;
      // Tab to the road's last stop, far down the page: the focused link is fully visible, below the bar.
      const target = page.locator('[data-road] a[href="/stack"]').filter({ visible: true });
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        if (await target.evaluate((e) => e === document.activeElement)) break;
      }
      await expect(target).toBeFocused();
      await page.waitForTimeout(400);
      const t = (await target.boundingBox())!;
      expect(t.y).toBeGreaterThanOrEqual(barBottom);
      expect(t.y + t.height).toBeLessThanOrEqual(viewport.height);
      // An #anchor jump: the section's heading sits below the bar.
      await page.goto("/#meet-ari");
      await page.waitForTimeout(600);
      const h = (await page.getByRole("heading", { name: "Meet Ari, your AI guide." }).filter({ visible: true }).boundingBox())!;
      expect(h.y).toBeGreaterThanOrEqual(barBottom);
    });

    test("flyers, stops and cards slide in and settle as they enter; once in, they stay (nothing fades back out)", async ({ page }) => {
      await ready(page);
      const flyer = page.locator("[data-reveal]").filter({ has: page.locator('a[href="/programs/prog-cashout-crew"]') }).filter({ visible: true });
      const look = () => flyer.evaluate((e) => ({ o: parseFloat(getComputedStyle(e).opacity), t: getComputedStyle(e).transform }));
      // Below the fold at first: waiting, not yet in.
      expect((await look()).o).toBeLessThan(0.5);
      await section(page, "flyers").evaluate((s) => s.scrollIntoView({ block: "start", behavior: "instant" }));
      await page.waitForTimeout(1500);
      expect(await look()).toEqual({ o: 1, t: expect.stringMatching(/^(none|matrix\(1, 0, 0, 1, 0, -?\d+(\.\d+)?\))$/) });
      // Scroll far away and back: still there.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(400);
      expect((await look()).o).toBe(1);
    });

    test("on the flyers, both pay tags pop in at the same moment, then where each one led", async ({ page }) => {
      await ready(page);
      // Motion runs opacity on the compositor, so sample the computed opacity every frame and note when each part is
      // more than half in.
      await page.evaluate(() => {
        const w = window as unknown as { __in: Record<string, number> };
        w.__in = {};
        const tick = () => {
          for (const el of document.querySelectorAll<HTMLElement>("[data-flyer-part]")) {
            const key = `${el.dataset.flyerPart}:${el.dataset.flyer}`;
            if (el.offsetParent !== null && !(key in w.__in) && parseFloat(getComputedStyle(el).opacity) > 0.5) w.__in[key] = performance.now();
          }
          if (Object.keys(w.__in).length < 4) requestAnimationFrame(tick);
        };
        // Start only once the parts are waiting (hidden) below the fold.
        requestAnimationFrame(tick);
      });
      await section(page, "flyers").evaluate((s) => s.scrollIntoView({ block: "start", behavior: "instant" }));
      await page.waitForTimeout(2500);
      const parts = await page.evaluate(() => (window as unknown as { __in: Record<string, number> }).__in);
      const [payA, payB, ledA, ledB] = ["pay:prog-cashout-crew", "pay:prog-peer-support", "led:prog-cashout-crew", "led:prog-peer-support"].map((k) => parts[k]);
      for (const v of [payA, payB, ledA, ledB]) expect(v, JSON.stringify(parts)).toBeGreaterThan(0);
      expect(Math.abs(payA - payB)).toBeLessThanOrEqual(50); // same timing on both
      expect(Math.abs(ledA - ledB)).toBeLessThanOrEqual(50);
      expect(Math.min(ledA, ledB)).toBeGreaterThan(Math.max(payA, payB)); // pay first, then where it led
    });

    test("flyers drift gently with scroll, smoothed by a spring; the page's own scroll is never changed", async ({ page }) => {
      await ready(page);
      await section(page, "flyers").evaluate((s) => s.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.waitForTimeout(1500);
      const drift = page.locator("[data-drift]").filter({ visible: true }).first();
      const y = () => drift.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m42);
      const a = await y();
      const before = await page.evaluate(() => scrollY);
      await page.evaluate(() => window.scrollBy(0, 200));
      expect(await page.evaluate(() => scrollY)).toBe(before + 200); // exactly where we asked: no hijacking
      await page.waitForTimeout(1200);
      const b = await y();
      expect(Math.abs(b - a)).toBeGreaterThan(1);
      expect(Math.abs(b)).toBeLessThanOrEqual(24); // gentle
    });

    test("no sideways scroll anywhere", async ({ page }) => {
      await ready(page);
      for (const n of ORDER) {
        await section(page, n).evaluate((s) => s.scrollIntoView({ block: "start", behavior: "instant" }));
        await page.waitForTimeout(300);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), n).toBe(true);
      }
    });
  });
}

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });

  test("everything is there at once: no entrances, no drift, no holds", async ({ page }) => {
    await ready(page);
    for (const n of ORDER) {
      await section(page, n).evaluate((s) => s.scrollIntoView({ block: "start", behavior: "instant" }));
      await page.waitForTimeout(200);
    }
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll("[data-reveal], [data-drift], [data-flyer-part]")].map((e) => [getComputedStyle(e).opacity, getComputedStyle(e).transform]),
    );
    expect(moving.length).toBeGreaterThan(0);
    for (const [o, t] of moving) {
      expect(o).toBe("1");
      expect(t).toBe("none");
    }
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  test("all content shows: flyers with pay and where they led, Meet Ari, every section", async ({ page }) => {
    await page.goto("/");
    for (const n of ORDER) await expect(section(page, n)).toHaveCount(1);
    for (const line of [
      "Which one would you take?",
      "$22–$28/hr",
      "No cash — Tuition covered",
      "2 of 11 got a job within 90 days of leaving",
      "7 of 8 got a job within 90 days of leaving",
      "Meet Ari, your AI guide.",
      "Do you need money coming in this month?",
    ]) {
      const el = page.getByText(line).filter({ visible: true }).first();
      await expect(el).toBeVisible();
      expect(await el.evaluate((e) => parseFloat(getComputedStyle(e).opacity))).toBe(1);
    }
    for (const [o] of await page.evaluate(() => [...document.querySelectorAll("[data-reveal], [data-flyer-part]")].map((e) => [getComputedStyle(e).opacity]))) {
      expect(o).toBe("1");
    }
  });
});
