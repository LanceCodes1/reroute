import { expect, test, type Page } from "@playwright/test";

// L2 "What's next" page. No Ari, no database writes. Visible-only matches: the app keeps hidden copies of earlier pages.
const SCREENS = [
  { name: "360", width: 360, height: 780 },
  { name: "1280", width: 1280, height: 800 },
  { name: "125% zoom (1024×640)", width: 1024, height: 640 },
];

const h1 = (page: Page) => page.getByRole("heading", { level: 1, name: "What's next" });

test("landing footer → What's next", async ({ page }) => {
  await page.goto("/");
  await page.locator("footer").getByRole("link", { name: "What's next" }).click();
  await expect(page).toHaveURL(/\/whats-next$/);
  await expect(h1(page)).toBeVisible();
});

// Changed Dec 8, 2026 (U43, Lance approved nav-list changes): What's next now sits in the sidebar after a divider, and is
// highlighted there. The About link still works. It stays out of the phone's bottom bar (it lives in More).
test("About → What's next; in the sidebar after the divider (highlighted), not in the phone bottom bar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/about");
  await page.getByRole("link", { name: "What's next →" }).click();
  await expect(page).toHaveURL(/\/whats-next$/);
  await expect(h1(page)).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /What.s next/ })).toHaveAttribute("aria-current", "page");
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /What.s next/ })).toHaveCount(0);
});

for (const s of SCREENS) {
  test(`at ${s.name}: both sections, the Coming soon tags, the honest line and the button; no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width: s.width, height: s.height });
    await page.goto("/whats-next");
    await expect(h1(page)).toBeVisible();
    await expect(page.getByText("Sample data, not real opportunities.").filter({ visible: true })).toBeVisible();
    for (const name of ["Live today", "Coming next"]) {
      await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
    }
    // Changed Dec 8, 2026 (U45, Lance approved when asked): My Route is a fourth Coming next card, so 4 tags, not 3.
    // Changed Dec 9, 2026 (Flyer Drop v1, Lance approved): Flyer Drop is now Live today, so 3 tags.
    await expect(page.getByText("Coming soon", { exact: true }).filter({ visible: true })).toHaveCount(3);
    await expect(
      page.locator("[data-section=live]").filter({ visible: true }).getByRole("heading", { level: 3, name: "Flyer Drop" }),
    ).toBeVisible();
    await expect(
      page.getByText("Today's programs are sample data. Real programs come after testing with navigators and partners.").filter({ visible: true }),
    ).toBeVisible();
    // Visible copy only: while the shell hydrates it can briefly hold two copies of the page.
    const button = page.getByRole("link", { name: "Explore programs" }).filter({ visible: true });
    await expect(button).toHaveCount(1);
    await expect(button).toBeVisible();
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // Nothing clipped sideways: every heading, tag and paragraph in main sits inside the window.
    const clipped = await page.locator("main").filter({ has: h1(page) }).evaluate((m) =>
      [...m.querySelectorAll("h1, h2, h3, p, a")]
        .filter((e) => (e as HTMLElement).checkVisibility())
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.left < -0.5 || r.right > window.innerWidth + 0.5;
        })
        .map((e) => e.textContent?.trim().slice(0, 30)),
    );
    expect(clipped).toEqual([]);
  });
}

test("Explore programs goes to /programs", async ({ page }) => {
  await page.goto("/whats-next");
  await expect(h1(page)).toBeVisible(); // the 404 page has its own "Explore programs" link
  await page.getByRole("link", { name: "Explore programs" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/programs$/);
});

test("keyboard: Tab reaches Explore programs with a visible 3 px focus ring", async ({ page }) => {
  await page.goto("/whats-next");
  await expect(h1(page)).toBeVisible();
  await page.waitForTimeout(600); // let the page hydrate, so Tab goes to the real controls
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      if (!a || a.textContent?.trim() !== "Explore programs") return null;
      const c = getComputedStyle(a);
      return { style: c.outlineStyle, width: parseFloat(c.outlineWidth) };
    });
    if (r) {
      expect(r.style).toBe("solid");
      expect(r.width).toBeGreaterThanOrEqual(3);
      return;
    }
  }
  throw new Error("Tab never reached Explore programs");
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("the page shows with no movement (fade only)", async ({ page }) => {
    await page.goto("/whats-next");
    await expect(h1(page)).toBeVisible();
    const anim = await page.locator("main").filter({ has: h1(page) }).evaluate((m) => getComputedStyle(m).animationName);
    expect(anim).not.toBe("page-enter"); // page-enter slides; under Reduce Motion only the fade runs
  });
});

for (const width of [360, 1280]) {
  test(`landing footer at ${width}: every link has a 44 px tall tap area, text stays 14 px, no overlap, no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const links = page.locator("footer a").filter({ visible: true });
    // Changed Dec 8, 2026 (U41 item 1, Lance approved in chat): the public "Admin · Navigator sign-in" link is removed, so
    // the footer has 2 links (About Reroute, What's next). Every other check is unchanged.
    await expect(links).toHaveCount(2);
    const boxes = await links.evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { name: e.textContent?.trim(), top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height, font: getComputedStyle(e).fontSize };
      }),
    );
    for (const b of boxes) {
      expect(b.height, `${b.name} tap height`).toBeGreaterThanOrEqual(44);
      expect(b.font, `${b.name} text size`).toBe("14px");
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const c = boxes[j];
        const overlap = Math.min(a.right, c.right) - Math.max(a.left, c.left) > 0.5 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 0.5;
        expect(overlap, `${a.name} × ${c.name}`).toBe(false);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
