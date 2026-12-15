import { expect, test, type Page } from "@playwright/test";

// U37: the cinematic landing, the Home item and the first stop. No Ari, no sign-in, no database writes.
// Matches are visible-only: the shell briefly renders a page twice while it hydrates.
// Changed Dec 8, 2026 (U41 rework, Lance approved: order, buttons, full-screen scenes, fading, three-card preview):
// hero → two flyers → the road → Meet Ari → final call to action; one main button each.
// Changed Dec 14, 2026 (a-video-embed, Lance approved: "the story video is on, so the landing and sidebar now include it"): the story video spot sits right below the hero now that its ID is set. Its one
// main action is the amber Play button (a button, not a link), so it has no main link (null).
const SCENES = ["hero", "story", "flyers", "how", "ari", "start"];
const MAIN = ["Explore programs", null, "Compare these two", "Why we built Reroute", "Ask Ari", "Find a paid program"];

const scene = (page: Page, name: string) => page.locator(`[data-scene="${name}"]`).filter({ visible: true });
// The opacity and vertical shift of a scene's content, as the visitor sees it.
const look = (page: Page, name: string) =>
  scene(page, name).evaluate((s) => {
    const c = s.querySelector("[data-scene-content]") as HTMLElement;
    return { opacity: parseFloat(getComputedStyle(c).opacity), transform: getComputedStyle(c).transform };
  });
// scrollIntoView honors the page's scroll-padding, so the section's top lands just under the pinned top bar.
async function scrollToScene(page: Page, name: string) {
  await scene(page, name).evaluate((s) => s.scrollIntoView({ block: "start", behavior: "instant" }));
  await page.waitForTimeout(700); // let the entrance springs settle
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test.describe(`${viewport.width} px`, () => {
    test.use({ viewport });

    test("six sections in order, one main button each, no sideways scroll at any point", async ({ page }) => {
      await page.goto("/");
      await expect(scene(page, "hero").locator("h1")).toHaveText("See where paid programs actually lead.");
      for (const [i, name] of SCENES.entries()) {
        await scrollToScene(page, name);
        const s = scene(page, name);
        const label = MAIN[i];
        const main = label === null ? s.locator("button.bg-action") : s.locator("a.bg-action");
        await expect(main).toHaveCount(1);
        if (label === null) await expect(s.locator("a.bg-action")).toHaveCount(0);
        else await expect(main).toHaveText(label);
        // Changed Dec 8, 2026 (U41 rework, Lance approved: full-screen scenes): sections can be taller than a screen now, so
        // scroll the button into view (as a reader or the keyboard would), then require it fully on screen and below the
        // pinned top bar, never under it.
        await main.scrollIntoViewIfNeeded();
        await page.waitForTimeout(700);
        await expect(main).toBeInViewport({ ratio: 1 });
        const barBottom = (await page.locator("header").filter({ visible: true }).first().boundingBox())!.height;
        expect((await main.boundingBox())!.y, `${name} button under the top bar`).toBeGreaterThanOrEqual(barBottom);
        expect((await main.boundingBox())!.height).toBeGreaterThanOrEqual(52 - 0.5);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `sideways scroll at ${name}`).toBe(true);
      }
    });

    // Changed Dec 8, 2026 (U41 rework, Lance approved: fading): sections never fade out or disappear as you scroll.
    test("sections never fade out or disappear: wherever you are, every section is fully shown and in place", async ({ page }) => {
      await page.goto("/");
      await page.waitForTimeout(800); // hydrated
      for (const [i, at] of SCENES.entries()) {
        await scrollToScene(page, at);
        for (const other of SCENES) expect(await look(page, other), `${other} while at ${at}`).toEqual({ opacity: 1, transform: "none" });
        // Every entrance (stops, flyers, cards) in the sections already passed is in and stays in.
        for (const reached of SCENES.slice(0, i)) {
          // A spring may still be settling (rising toward 1); it must get there, never fade back.
          await expect
            .poll(() => scene(page, reached).evaluate((s) => Math.min(1, ...[...s.querySelectorAll("[data-reveal], [data-flyer-part]")].map((e) => parseFloat(getComputedStyle(e).opacity)))), {
              message: `${reached} items while at ${at}`,
              timeout: 3000,
            })
            .toBe(1);
        }
      }
    });

    // Changed Dec 8, 2026 (U41 item 1, Lance approved): the decorative route line is replaced by the road's line
    // (landing-road.spec.ts covers it in detail). Same promise: a line draws as you scroll.
    test("the road's line draws as you scroll", async ({ page }) => {
      await page.goto("/");
      await page.waitForTimeout(800);
      // Through the visible SVG: the phone line is perfectly straight, so the path itself has a zero-width box.
      const path = page.locator("[data-road] svg").filter({ visible: true }).locator("path[data-road-line]");
      await expect(path).toHaveCount(1);
      const drawn = () => path.evaluate((p) => (getComputedStyle(p).strokeDasharray === "none" ? 1 : parseFloat(getComputedStyle(p).strokeDasharray.split(/[ ,]+/)[0])));
      const top = await drawn();
      await scrollToScene(page, "start");
      expect(await drawn()).toBeGreaterThan(top);
    });

    // Changed Dec 8, 2026 (U41 item 1, Lance approved): the scroll snap is removed. Same promise, stronger: never mandatory
    // (now none at all), and the footer is reachable at the very bottom.
    test("no scroll snap, and the footer is reachable at the very bottom", async ({ page }) => {
      await page.goto("/");
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType)).toBe("none");
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
      await page.waitForTimeout(600);
      await expect(page.getByRole("link", { name: "About Reroute", exact: true })).toBeInViewport();
    });
  });
}

test.describe("Reduce Motion", () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

  // Changed Dec 8, 2026 (U41 item 1, Lance approved): the road's line replaces the route line; same promise (drawn whole).
  test("every scene is fully shown and still at every point, no snap, and the road's line is drawn whole", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType)).toMatch(/none/);
    for (const name of SCENES) {
      await scrollToScene(page, name);
      for (const other of SCENES) expect(await look(page, other), `${other} while at ${name}`).toEqual({ opacity: 1, transform: "none" });
    }
    const path = page.locator("[data-road] svg").filter({ visible: true }).locator("path[data-road-line]");
    await expect(path).toHaveCount(1);
    expect(await path.evaluate((p) => getComputedStyle(p).strokeDasharray)).toMatch(/^(none|1(px)?[ ,]+0(px)?)$/);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });

  test("all the words are there and readable: nothing hidden or faded", async ({ page }) => {
    await page.goto("/");
    for (const name of SCENES) {
      // Without JavaScript the streamed page also leaves a hidden copy; the visible one is what people read.
      const s = scene(page, name);
      await expect(s).toHaveCount(1);
      expect(await look(page, name), name).toEqual({ opacity: 1, transform: "none" });
      await expect(s.locator(name === "story" ? "button.bg-action" : "a.bg-action")).toHaveCount(1);
    }
    // Changed Dec 8, 2026 (U41 item 1, Lance approved): "Know what it pays." became the road's first stop's words.
    for (const line of ["Time is currency.", "See what each program pays.", "Sample data, not real opportunities.", "2 of 11 got a job within 90 days of leaving"]) {
      await expect(page.getByText(line).filter({ visible: true }).first()).toBeVisible();
    }
  });
});

test.describe("hover and press", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("a clickable program card lifts with a glow; a step (not clickable) does not move", async ({ page }) => {
    await page.goto("/");
    // Changed Dec 8, 2026 (U41 rework, Lance approved: three-card preview): the clickable card is now a flyer.
    const card = page.locator('[data-scene="flyers"] a[href="/programs/prog-peer-support"]').filter({ visible: true });
    await scrollToScene(page, "flyers");
    const before = await card.evaluate((e) => getComputedStyle(e).transform);
    await card.hover();
    await page.waitForTimeout(250);
    const after = await card.evaluate((e) => ({ t: getComputedStyle(e).transform, s: getComputedStyle(e).boxShadow }));
    expect(before).toBe("none");
    expect(after.t).toMatch(/matrix\(1, 0, 0, 1, 0, -2\)/);
    expect(after.s).not.toBe("none");

    // Changed Dec 8, 2026 (U41 item 1, Lance approved): the steps became links (the road's stops). The "doesn't move"
    // promise now uses the words under the road, which aren't clickable.
    await scrollToScene(page, "how");
    const words = page.locator('[data-scene="how"]').getByText("No rankings. No pressure. You decide.").filter({ visible: true });
    await words.hover();
    await page.waitForTimeout(250);
    expect(await words.evaluate((e) => getComputedStyle(e).transform)).toBe("none");
  });
});

test.describe("phone press", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("a clickable card presses in on touch (no hover lift on phones)", async ({ page }) => {
    await page.goto("/");
    // Changed Dec 8, 2026 (U41 rework, Lance approved: three-card preview): the clickable card is now a flyer.
    await scrollToScene(page, "flyers");
    const card = page.locator('[data-scene="flyers"] a[href="/programs/prog-cashout-crew"]').filter({ visible: true });
    const has = await card.evaluate(() => matchMedia("(hover: none)").matches);
    expect(has).toBe(true);
    // :active only lasts while the finger is down, so read the rule the browser applies to it.
    const press = await page.evaluate(() =>
      [...document.styleSheets].flatMap((s) => [...s.cssRules]).some(
        (r) => r instanceof CSSMediaRule && r.conditionText.includes("hover: none") && r.cssText.includes(".lift:active") && r.cssText.includes("scale(0.98)"),
      ),
    );
    expect(press).toBe(true);
  });
});

test.describe("Home", () => {
  test("desktop: Home (house icon) is the first item in the sidebar and goes to the landing page", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/programs");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toHaveCount(1);
    const first = nav.getByRole("link").first();
    await expect(first).toHaveAccessibleName("Home");
    await expect(first).toHaveAttribute("href", "/");
    await expect(first.locator("svg.lucide-house")).toHaveCount(1);
    await first.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("h1")).toHaveText("See where paid programs actually lead.");
  });

  test("phone: Home is the first item in More, and the logo goes home with a house icon beside it", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/routes");
    await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(1);
    const logo = page.getByRole("link", { name: "Reroute home" }).filter({ visible: true });
    await expect(logo).toHaveAttribute("href", "/");
    await expect(logo.locator("svg.lucide-house")).toBeVisible();
    expect((await logo.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(async () => {
      await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "More" }).click();
      await expect(page.getByRole("dialog", { name: "More" })).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    const first = page.getByRole("dialog", { name: "More" }).getByRole("navigation").getByRole("link").first();
    await expect(first).toHaveAccessibleName("Home");
    await expect(first).toHaveAttribute("href", "/");
    await first.click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("on every page the logo goes home; the house icon shows on phones only", async ({ page }) => {
    for (const path of ["/", "/programs", "/routes", "/about", "/whats-next"]) {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);
      const logo = page.getByRole("link", { name: "Reroute home" }).filter({ visible: true });
      await expect(logo, path).toHaveCount(1);
      await expect(logo).toHaveAttribute("href", "/");
      await expect(logo.locator("svg.lucide-house")).toBeHidden();
      await page.setViewportSize({ width: 390, height: 800 });
      await expect(page.getByRole("link", { name: "Reroute home" }).filter({ visible: true }).locator("svg.lucide-house"), path).toBeVisible();
    }
  });
});

test("first stop: a fresh visit (no cookies) shows the landing page and stays there", async ({ browser }) => {
  const context = await browser.newContext({ storageState: test.info().project.use.storageState ?? undefined });
  const page = await context.newPage();
  await page.goto("/");
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {}); // Clerk loads its script in the background
  await page.waitForTimeout(1500);
  expect(new URL(page.url()).pathname).toBe("/");
  await expect(page.locator("h1")).toHaveText("See where paid programs actually lead.");
  await context.close();
});
