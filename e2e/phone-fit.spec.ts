import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import path from "node:path";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// Phone fix pass (Lance, Dec 14, real iPhone): no sideways scroll at 375/390; fields are 16px so iOS never zooms; the Ari sheet fits the
// screen (about 40% high, only the reply scrolls, title, field, mic and Send always visible); the bottom nav hides while typing.
const email = process.env.E2E_CLERK_USER_EMAIL;
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const SHOT_DIR = process.env.PHONE_SHOTS; // e.g. docs/review/phone-fix/before
const PAGES = ["/", "/programs", "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support", "/routes", "/stack", "/ari"];
const bubble = (page: Page) => page.getByRole("dialog", { name: "Ari Copilot" });
const box = (page: Page) => bubble(page).getByRole("textbox", { name: "Tell Ari what you want" });
const nav = (page: Page) => page.locator("nav[aria-label='Main']").filter({ has: page.getByText("Ask Ari") }).last();

async function signIn(page: Page, to: string) {
  if (!email) {
    expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
    test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in test skipped");
  }
  test.setTimeout(Math.max(test.info().timeout, 120_000));
  await gotoWithClerkRetry(page, to);
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
  await page.locator("h1").filter({ visible: true }).first().waitFor();
}
const sideways = (page: Page) =>
  page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const wide: string[] = [];
    for (const e of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      if (cs.display === "none" || cs.visibility === "hidden" || r.width === 0) continue;
      if (e.closest(".sr-only")) continue;
      if (e.closest("[data-copilot-hello], .ari-copilot-hello")) continue;
      let clipped = false;
      for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p);
        if (/(hidden|clip|auto|scroll)/.test(o.overflowX) && p.getBoundingClientRect().right <= W + 1) clipped = true;
      }
      if (!clipped && (r.right > W + 1 || r.left < -1)) wide.push(`${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").split(/\s+/).slice(0, 3).join(".")} ${Math.round(r.left)}..${Math.round(r.right)}`);
    }
    return { W, scrollW: document.documentElement.scrollWidth, wide: wide.slice(0, 5) };
  });

for (const width of [375, 390]) {
  test.describe(`phone ${width}`, () => {
    test.use({ viewport: { width, height: width === 375 ? 667 : 844 }, hasTouch: true, isMobile: true });

    for (const p of PAGES) {
      test(`${p.split("?")[0]} has no sideways scroll and every field is 16px`, async ({ page }) => {
        await page.goto(p);
        await page.locator("h1").filter({ visible: true }).first().waitFor();
        const s = await sideways(page);
        expect(s.scrollW, `scrollWidth ${s.scrollW} > ${s.W}`).toBeLessThanOrEqual(s.W);
        expect(s.wide, "elements past the right edge").toEqual([]);
        const small = await page.evaluate(() =>
          [...document.querySelectorAll("input, textarea, select")]
            .filter((e) => !/^(checkbox|radio|hidden|range|file|submit|button|color|image)$/.test((e as HTMLInputElement).type) && getComputedStyle(e).display !== "none")
            .map((e) => ({ tag: e.tagName, size: parseFloat(getComputedStyle(e).fontSize) }))
            .filter((f) => f.size < 16),
        );
        expect(small, "fields under 16px make iOS zoom").toEqual([]);
      });
    }

    test("signed in: the Ari sheet fits, field focused, nav hides while typing", async ({ page }) => {
      const long = Array.from({ length: 30 }, (_, i) => `Sentence ${i + 1} of a long reply that fills the reply area.`).join(" ");
      void page.route("**/api/copilot", (route: Route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ kind: "ok", reply: long, action: null, offer: null, source: "model" }) }));
      await signIn(page, "/programs");
      await page.locator("button.ari-copilot-spark").click();
      await expect(box(page)).toBeVisible();
      await box(page).click();
      await expect(box(page)).toBeFocused();
      const vh = page.viewportSize()!.height;

      // A long reply: the sheet stays about 40% high; only the reply area scrolls.
      await box(page).fill("tell me everything");
      await page.keyboard.press("Enter");
      await expect(bubble(page).locator("[data-copilot-reply]")).toBeVisible();
      await box(page).focus();
      if (SHOT_DIR) await page.screenshot({ path: path.join(SHOT_DIR, `${width}-signed-in-sheet-focused.png`) });
      expect(parseFloat(await box(page).evaluate((el) => getComputedStyle(el).fontSize)), "textarea font-size").toBeGreaterThanOrEqual(16);
      const d = bubble(page);
      const b = (await d.boundingBox())!;
      expect(b.height, "sheet height").toBeLessThanOrEqual(Math.max(vh * 0.4, 15 * 16) + 1);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, "right edge inside the screen").toBeLessThanOrEqual(width);
      expect(await d.evaluate((el) => el.scrollHeight <= el.clientHeight + 1), "sheet itself does not scroll").toBe(true);
      expect(await d.locator("[data-copilot-scroll]").evaluate((el) => el.scrollHeight > el.clientHeight), "the reply area scrolls").toBe(true);
      for (const loc of [d.getByRole("heading", { name: "Ari Copilot" }), box(page), d.getByRole("button", { name: "Talk to Ari" }), d.getByRole("button", { name: "Send" })]) {
        await expect(loc).toBeVisible();
        const r = (await loc.boundingBox())!;
        expect(r.x, "left").toBeGreaterThanOrEqual(0);
        expect(r.x + r.width, "right").toBeLessThanOrEqual(width);
        expect(r.y + r.height, "bottom").toBeLessThanOrEqual(vh);
      }
      await box(page).fill("one more");
      await box(page).focus();
      const s = await sideways(page);
      expect(s.scrollW).toBeLessThanOrEqual(s.W);
      expect(s.wide).toEqual([]);

      // The bottom nav gets out of the way while a field has focus, and returns on blur.
      await expect(nav(page)).toBeHidden();
      // The sheet being open keeps the nav out (so the sheet never shifts when the box loses focus); closing it brings the nav back.
      await box(page).blur();
      await expect(nav(page)).toBeHidden();
      await bubble(page).getByRole("button", { name: "Close Ari Copilot" }).click();
      await expect(nav(page)).toBeVisible();
    });
  });
}
