import { expect, test, type Page } from "@playwright/test";
import { gotoWithClerkRetry } from "./helpers/clerkRetry";

// L3 keyboard pass and Reduce Motion pass over every public page. No Ari, no database writes.
const PAGES = [
  "/",
  "/programs",
  "/programs/prog-cashout-crew",
  "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support",
  "/stack",
  "/routes",
  "/about",
  "/sign-in",
  "/this-page-does-not-exist",
];

async function ready(page: Page, path: string) {
  await gotoWithClerkRetry(page, path); // /sign-in loads Clerk, which can answer with its rate-limit JSON instead of the page
  await page.locator("h1").first().waitFor();
  await page.waitForTimeout(600); // let the page finish hydrating, so Tab goes to the real controls
}

test.describe("keyboard", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of PAGES) {
    test(`Tab through ${path}: every stop shows a visible focus ring, and focus is never trapped`, async ({ page }) => {
      test.setTimeout(120_000); // room for one Clerk rate-limit wait (up to 30 s)
      await ready(page, path);
      const hidden: string[] = [];
      let left = false;
      let stops = 0;
      for (let i = 0; i < 150; i++) {
        await page.keyboard.press("Tab");
        const r = await page.evaluate(() => {
          const a = document.activeElement;
          if (!a || a === document.body || a === document.documentElement) return null;
          if (a.tagName === "IFRAME") return { name: "iframe", ring: true };
          // Vercel adds its own feedback toolbar to preview deployments only (never to production); it is not our page.
          if (a.tagName === "VERCEL-LIVE-FEEDBACK") return { name: "vercel preview toolbar", ring: true };
          // The sign-in form is Clerk's own (it draws its own focus style); the page around it is ours.
          if (a.closest(".cl-rootBox, .cl-signIn-root, [class*='cl-']")) return { name: "clerk", ring: true };
          const shows = (e: Element) => {
            const c = getComputedStyle(e);
            return c.outlineStyle !== "none" && parseFloat(c.outlineWidth) >= 2;
          };
          let ring = shows(a);
          let e: Element | null = a;
          for (let k = 0; k < 3 && !ring && e?.parentElement; k++) {
            e = e.parentElement;
            ring = shows(e); // a card rings the whole card when its link has focus
          }
          return { name: `${a.tagName} ${(a.getAttribute("aria-label") || a.textContent || a.getAttribute("href") || "").trim().slice(0, 30)}`, ring };
        });
        if (r === null) {
          left = true; // focus went on to the browser: it can leave the page, so it is not trapped
          break;
        }
        stops++;
        if (!r.ring) hidden.push(r.name);
      }
      expect(left, `focus never left the page after ${stops} stops`).toBe(true);
      expect(stops).toBeGreaterThan(3);
      expect(hidden, "stops with no visible focus ring").toEqual([]);
    });
  }
});

test.describe("Reduce Motion", () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

  for (const path of PAGES) {
    test(`${path}: nothing moves (no animation changes position or size)`, async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { __moving: string[] };
        w.__moving = [];
        const orig = Element.prototype.animate;
        Element.prototype.animate = function (kf: Keyframe[] | PropertyIndexedKeyframes | null, opts?: number | KeyframeAnimationOptions) {
          const keys = Array.isArray(kf) ? kf.flatMap((f) => Object.keys(f)) : Object.keys(kf ?? {});
          if (keys.some((k) => /transform|translate|scale|rotate|width|height|top|left/.test(k))) w.__moving.push(keys.join(","));
          return orig.call(this, kf as Keyframe[], opts);
        };
      });
      await gotoWithClerkRetry(page, path);
      await page.locator("h1").first().waitFor();
      const moving = async () =>
        page.evaluate(() => {
          const running = document.getAnimations().flatMap((a) => {
            const kf = (a.effect as KeyframeEffect | null)?.getKeyframes?.() ?? [];
            const props = [...new Set(kf.flatMap((f) => Object.keys(f)))];
            // A color change (e.g. borderTopColor) isn't movement, though its name contains "top" or "left" (Lance, Dec 8).
            return props.filter((p) => !/color$/i.test(p) && /transform|translate|scale|rotate|width|height|inset|top|left/i.test(p));
          });
          return { css: running, js: (window as unknown as { __moving: string[] }).__moving };
        });
      expect(await moving()).toEqual({ css: [], js: [] });
      await page.waitForTimeout(1200);
      expect(await moving()).toEqual({ css: [], js: [] });
    });
  }
});
