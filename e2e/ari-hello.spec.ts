import { expect, test, type Page } from "@playwright/test";

// Hello fix (Lance, Dec 14): the hello bubble never covers page content. Not on /compare at all; on phones it sits ABOVE the spark, not
// beside it; on every page it shows on, it overlaps no visible text.
const hello = (page: Page) => page.locator(".ari-copilot-hello");
const spark = (page: Page) => page.locator("button.ari-copilot-spark");

// Every visible text run on the page (not Ari's own spark or the hello) that the hello box touches.
async function covered(page: Page) {
  return page.evaluate(() => {
    const h = document.querySelector(".ari-copilot-hello")!.getBoundingClientRect();
    const hits: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent?.trim() || el.closest(".ari-copilot, .sr-only, script, style, noscript")) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) {
        if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight) continue;
        if (r.left < h.right && r.right > h.left && r.top < h.bottom && r.bottom > h.top) hits.push(n.textContent.trim().slice(0, 40));
      }
    }
    return hits;
  });
}

for (const vp of [{ name: "phone 390", width: 390, height: 844, mobile: true }, { name: "phone 375", width: 375, height: 667, mobile: true }, { name: "desktop 1280", width: 1280, height: 800, mobile: false }]) {
  test.describe(vp.name, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.mobile, isMobile: vp.mobile });

    // A spot touching page text is never used, so on a busy page there may be no hello at all; when it shows, it covers nothing.
    const seen: string[] = [];
    for (const path of ["/programs", "/programs/prog-cashout-crew", "/routes", "/stack"]) {
      test(`${path}: if the hello shows it overlaps no visible text${vp.mobile ? " and sits above the spark" : ""}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(path);
        await expect(spark(page)).toBeVisible();
        await page.waitForTimeout(1500);
        if ((await hello(page).count()) === 0) {
          console.log(`HELLO ${vp.name} ${path}: none`);
          return;
        }
        console.log(`HELLO ${vp.name} ${path}: shown`);
        seen.push(path);
        expect(await covered(page), "page text under the hello").toEqual([]);
        const hb = (await hello(page).boundingBox())!;
        const sb = (await spark(page).boundingBox())!;
        expect(hb.x).toBeGreaterThanOrEqual(0);
        expect(hb.x + hb.width).toBeLessThanOrEqual(vp.width);
        if (vp.mobile) expect(hb.y + hb.height, "above the spark, not beside it").toBeLessThanOrEqual(sb.y + 1);
        else expect(hb.x + hb.width, "left of the spark").toBeLessThanOrEqual(sb.x);
      });
    }

    test("scrolling hides the hello", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/routes");
      await expect(spark(page)).toBeVisible();
      await page.waitForTimeout(1200);
      if ((await hello(page).count()) === 0) return;
      await page.mouse.wheel(0, 300);
      await expect(hello(page)).toHaveCount(0);
    });

    test("/compare: no hello at all", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support");
      await expect(spark(page)).toBeVisible();
      await page.waitForTimeout(3000);
      await expect(hello(page)).toHaveCount(0);
    });
  });
}
