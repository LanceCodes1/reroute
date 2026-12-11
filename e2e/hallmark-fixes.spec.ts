import { expect, test, type Locator, type Page } from "@playwright/test";
import { contrastFailures } from "./helpers/contrast";

// Hallmark fixes (Lance, Dec 11; audit docs/design/hallmark-audit.md). Read only: no Ari call, no sign-in, no writes.
const TRIO = "prog-cashout-crew,prog-night-aide,prog-peer-support";
const APP_PAGES = [
  "/programs",
  "/programs/prog-cashout-crew",
  `/compare?ids=${TRIO}`,
  `/ari?ids=${TRIO}`,
  "/stack",
  "/routes",
  "/flyer-drop",
  "/about",
  "/whats-next",
  "/about/creator",
];
const SIZES = [
  { width: 390, height: 844, h1: 28 },
  { width: 1280, height: 800, h1: 36 },
];
const AMBER = "rgb(255, 191, 71)";
const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });

async function open(page: Page, url: string, size: { width: number; height: number }, theme: "light" | "dark" = "light") {
  await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
  await page.setViewportSize(size);
  await page.goto(url);
  await expect(main(page).locator("h1")).toBeVisible();
  await page.waitForTimeout(700); // hydrated, reveals done
}

// The tappable height: how far up and down from the center a tap still lands on this element (pseudo-element hit
// areas count; that is what a finger hits).
async function hitHeight(target: Locator) {
  await target.evaluate((el) => el.scrollIntoView({ block: "center" })); // clear of the sticky header and bottom nav
  return target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const x = r.left + Math.min(r.width / 2, 12);
    const cy = r.top + r.height / 2;
    const hits = (y: number) => {
      const at = document.elementFromPoint(x, y);
      return !!at && (at === el || el.contains(at));
    };
    let up = 0;
    while (up < 40 && hits(cy - up - 1)) up++;
    let down = 0;
    while (down < 40 && hits(cy + down + 1)) down++;
    return up + down + 1;
  });
}

for (const s of SIZES) {
  test(`2. every app page's h1 is ${s.h1} px at ${s.width}`, async ({ page }) => {
    for (const url of APP_PAGES) {
      await open(page, url, s);
      const h1 = main(page).locator("h1").first();
      const look = await h1.evaluate((e) => ({ size: parseFloat(getComputedStyle(e).fontSize), family: getComputedStyle(e).fontFamily }));
      expect(look.size, url).toBe(s.h1);
      expect(look.family.toLowerCase(), url).toContain("manrope");
    }
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const s of SIZES) {
    test(`1. ${theme} at ${s.width}: Ask Ari's picked chips are outlined with a check, never amber`, async ({ page }) => {
      await open(page, `/ari?ids=${TRIO}`, s, theme);
      const picked = main(page).locator("label:has(input:checked)");
      await expect(picked).toHaveCount(3);
      for (const chip of await picked.all()) {
        const look = await chip.evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor, ring: getComputedStyle(e).boxShadow }));
        expect(look.bg).not.toBe(AMBER);
        expect(look.ring, "a 2 px ring").toMatch(/0px 0px 0px 2px/);
        await expect(chip.locator("svg")).toBeVisible(); // the check
      }
      const unpicked = main(page).locator("label:has(input[type=radio]:not(:checked))").first();
      await expect(unpicked.locator("svg")).toBeHidden();
    });

    test(`1. ${theme} at ${s.width}: Routes' selected tab and selected summary card are outlined with a check, never amber`, async ({ page }) => {
      await open(page, "/routes", s, theme);
      const tab = main(page).getByRole("tab", { selected: true });
      const tabLook = await tab.evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor, ring: getComputedStyle(e).boxShadow }));
      expect(tabLook.bg).not.toBe(AMBER);
      expect(tabLook.ring).toMatch(/0px 0px 0px 2px/);
      await expect(tab.locator("svg")).toBeVisible();
      for (const other of await main(page).getByRole("tab", { selected: false }).all()) await expect(other.locator("svg")).toHaveCount(0);
      const card = main(page).locator("button[aria-pressed=true]");
      await expect(card).toHaveCount(1);
      expect(await card.evaluate((e) => getComputedStyle(e).boxShadow)).toMatch(/0px 0px 0px 2px/);
      await expect(card.locator("svg")).toBeVisible();
      await expect(card).toContainText("Showing");
    });
  }
}

for (const s of SIZES) {
  test(`3. at ${s.width}: every listed tap target is at least 44 px tall`, async ({ page }) => {
    await open(page, "/programs", s);
    const names = main(page).locator("article h2 a");
    expect(await names.count()).toBeGreaterThan(3);
    for (const a of (await names.all()).slice(0, 4)) expect(await hitHeight(a), "Browse name").toBeGreaterThanOrEqual(44);

    await open(page, `/compare?ids=${TRIO}`, s);
    const chips = main(page).locator("section[aria-labelledby=comparing-title] ul h2 a");
    await expect(chips).toHaveCount(3);
    for (const a of await chips.all()) expect(await hitHeight(a), "Compare chip name").toBeGreaterThanOrEqual(44);
    const figures = main(page).locator("[data-percent-trigger]");
    await expect(figures).toHaveCount(3);
    for (const f of await figures.all()) expect(await hitHeight(f), "X of Y figure").toBeGreaterThanOrEqual(44);

    await open(page, "/programs/prog-cashout-crew", s);
    expect(await hitHeight(main(page).getByRole("link", { name: "← All programs" })), "← All programs").toBeGreaterThanOrEqual(44);

    await open(page, "/about/creator", s);
    expect(await hitHeight(main(page).getByRole("link", { name: "← Back to About" })), "← Back to About").toBeGreaterThanOrEqual(44);
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const s of SIZES) {
    test(`4. ${theme} at ${s.width}: Ari's card is violet (edge and label), AA`, async ({ page }) => {
      await open(page, `/ari?ids=${TRIO}`, s, theme);
      const card = main(page).locator("section[aria-labelledby=ari-panel-title]");
      const want = theme === "light" ? "rgb(109, 74, 224)" : "rgb(169, 155, 255)";
      expect(await card.evaluate((e) => getComputedStyle(e).borderTopColor)).toBe(want);
      const label = card.getByText("Ari is an AI explainer, not a case manager.");
      expect(await label.evaluate((e) => getComputedStyle(e).color)).toBe(want);
      const r = await contrastFailures(page, "main section[aria-labelledby=ari-panel-title]");
      expect(r.perRoot[0]).toBeGreaterThan(0);
      expect(r.fails).toEqual([]);
    });
  }
}

for (const s of SIZES) {
  test(`4. at ${s.width}: the landing's Meet Ari card is violet too (edge and label), AA`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto("/");
    const card = page.locator(".ari-card");
    await card.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    expect(await card.evaluate((e) => getComputedStyle(e).borderTopColor)).toBe("rgb(169, 155, 255)");
    expect(await card.getByText("AI guide", { exact: true }).evaluate((e) => getComputedStyle(e).color)).toBe("rgb(169, 155, 255)");
    const r = await contrastFailures(page, ".ari-card");
    expect(r.fails).toEqual([]);
  });

  test(`5. at ${s.width}: the landing pay tag is an outlined chip, not amber, and still big`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto("/");
    const tags = page.locator('[data-flyer-part="pay"]');
    await expect(tags).toHaveCount(2);
    await tags.first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500); // the pop-in has run
    for (const t of await tags.all()) {
      const look = await t.evaluate((e) => {
        const c = getComputedStyle(e);
        return { bg: c.backgroundColor, border: parseFloat(c.borderTopWidth), size: parseFloat(c.fontSize), weight: Number(c.fontWeight) };
      });
      expect(look.bg).not.toBe(AMBER);
      expect(look.border).toBeGreaterThanOrEqual(2);
      expect(look.size).toBeGreaterThanOrEqual(20);
      expect(look.weight).toBeGreaterThanOrEqual(700);
    }
  });

  test(`6. at ${s.width}: program page labels are sentence case and 'Add to compare' is its one amber button`, async ({ page }) => {
    await open(page, "/programs/prog-cashout-crew", s);
    const caps = await main(page).evaluate((m) => [...m.querySelectorAll("*")].filter((e) => getComputedStyle(e).textTransform === "uppercase").length);
    expect(caps).toBe(0);
    await expect(main(page).getByRole("heading", { name: "Pay", exact: true })).toHaveText("Pay");
    const add = main(page).getByRole("button", { name: "Add to compare" });
    expect(await add.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(AMBER);
    const ambers = await main(page).evaluate((m, amber) => [...m.querySelectorAll("a, button")].filter((e) => getComputedStyle(e).backgroundColor === amber).length, AMBER);
    expect(ambers).toBe(1);
  });
}
