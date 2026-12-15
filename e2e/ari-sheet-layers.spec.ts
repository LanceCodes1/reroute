import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import path from "node:path";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// Phone bugs from Lance's real iPhone (Dec 14): the sheet sits above ALL page chrome and is opaque; the spark and hello are hidden while it is
// open; with the keyboard up its bottom is pinned to the keyboard's top (visualViewport); one focus ring on the text box.
const email = process.env.E2E_CLERK_USER_EMAIL;
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const SHOT_DIR = process.env.LAYER_SHOTS;
const PICKS_KEY = "reroute.comparePicks.v1";
const bubble = (page: Page) => page.getByRole("dialog", { name: "Ari Copilot" });
const box = (page: Page) => bubble(page).getByRole("textbox", { name: "Tell Ari what you want" });
const PAGES = ["/flyer-drop", "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support", "/programs"];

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
// A stand-in visualViewport the test can move (a real keyboard can't be raised in a test browser).
async function fakeViewport(page: Page) {
  await page.addInitScript(() => {
    const vv = Object.assign(new EventTarget(), { height: window.innerHeight, width: window.innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1 });
    Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
    (window as unknown as { __vv: typeof vv }).__vv = vv;
  });
}
async function setVV(page: Page, height: number, offsetTop = 0) {
  await page.evaluate(([h, o]) => {
    const vv = (window as unknown as { __vv: { height: number; offsetTop: number; dispatchEvent: (e: Event) => boolean } }).__vv;
    vv.height = h;
    vv.offsetTop = o;
    vv.dispatchEvent(new Event(o ? "scroll" : "resize"));
  }, [height, offsetTop]);
}
function stub(page: Page, reply: string) {
  void page.route("**/api/copilot", (route: Route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ kind: "ok", reply, action: null, offer: null, source: "model" }) }));
}

for (const vp of [{ name: "390", width: 390, height: 844, mobile: true }, { name: "1280", width: 1280, height: 800, mobile: false }]) {
  test.describe(`sheet layers at ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.mobile, isMobile: vp.mobile });

    for (const p of PAGES) {
      test(`${p.split("?")[0]}: the sheet is above every page element (a Back link included), opaque, and the spark is hidden while it is open`, async ({ page }) => {
        stub(page, "A reply.");
        await page.addInitScript(([k]) => sessionStorage.setItem(k, JSON.stringify(["prog-cashout-crew", "prog-night-aide"])), [PICKS_KEY]); // shows the Compare bar
        await signIn(page, p);
        await expect(page.locator("button.ari-copilot-spark")).toBeVisible();
        await page.locator("button.ari-copilot-spark").click();
        await page.waitForTimeout(400);
        if (SHOT_DIR) await page.screenshot({ path: path.join(SHOT_DIR, `${vp.name}-${p.split("?")[0].replace(/\W/g, "") || "home"}-sheet-open.png`) });
        // The spark (the launcher) and any hello are hidden while the sheet is open.
        await expect(page.locator("button.ari-copilot-spark")).toBeHidden();
        await expect(page.locator(".ari-copilot-hello")).toHaveCount(0);
        await expect(page.locator("[data-page-guide] button"), "the page guide button gets out of the way").toBeHidden();
        // Opaque: alpha 1 on the sheet's own background.
        const alpha = await bubble(page).evaluate((el) => {
          const cx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
          cx.clearRect(0, 0, 1, 1);
          cx.fillStyle = getComputedStyle(el).backgroundColor;
          cx.fillRect(0, 0, 1, 1);
          return cx.getImageData(0, 0, 1, 1).data[3];
        });
        expect(alpha, "sheet background alpha").toBe(255);
        // Put the page's real "back" link (or a link) at the top chrome level under the sheet: it must still lose.
        const r = (await bubble(page).boundingBox())!;
        await page.evaluate(([x, y]) => {
          const a = document.querySelector<HTMLElement>("a[href='/whats-next'], main a, a");
          if (a) Object.assign(a.style, { position: "fixed", zIndex: "50", left: `${x}px`, top: `${y}px`, background: "#fff" });
        }, [r.x + 40, r.y + r.height / 2]);
        const covered = await page.evaluate(
          ([x, y, w, h]) => {
            const bad: string[] = [];
            for (let i = 1; i <= 4; i++)
              for (let j = 1; j <= 4; j++) {
                const px = x + (w * i) / 5;
                const py = y + (h * j) / 5;
                const el = document.elementFromPoint(px, py);
                if (!el?.closest("#ari-copilot-panel")) bad.push(`${Math.round(px)},${Math.round(py)} ${el?.tagName}.${(el?.getAttribute("class") ?? "").slice(0, 30)}`);
              }
            return bad;
          },
          [r.x, r.y, r.width, r.height],
        );
        expect(covered, "points inside the sheet where something else is on top").toEqual([]);
        // Close brings the spark back and focus returns to it.
        await bubble(page).getByRole("button", { name: "Close Ari Copilot" }).click();
        await expect(page.locator("button.ari-copilot-spark")).toBeVisible();
        await expect(page.locator("button.ari-copilot-spark")).toBeFocused();
      });
    }

    test("keyboard: the sheet's bottom is pinned to the top of the keyboard, following visualViewport resize and scroll", async ({ page }) => {
      test.skip(!vp.mobile, "phones only");
      stub(page, "A reply.");
      await fakeViewport(page);
      await signIn(page, "/flyer-drop");
      await page.locator("button.ari-copilot-spark").click();
      await box(page).click();
      const H = vp.height;
      const bottom = async () => Math.round((await bubble(page).boundingBox())!.y + (await bubble(page).boundingBox())!.height);
      await setVV(page, H - 336); // keyboard opens: bottom = innerHeight - (vv.height + vv.offsetTop) = 336
      await expect.poll(bottom, "keyboard 336 px").toBe(H - 336);
      await setVV(page, H - 336, 60); // the page panned 60 px: inset 276
      await expect.poll(bottom, "panned").toBe(H - 276);
      await setVV(page, H); // keyboard gone: the sheet rests 16 px above the screen bottom
      await expect.poll(bottom, "keyboard gone").toBe(H - 16);
      if (SHOT_DIR) {
        await setVV(page, H - 336);
        await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(SHOT_DIR, `${vp.name}-flyerdrop-keyboard.png`) });
      }
    });

    test("one focus ring on the text box: touching its border, at least 3:1 against the sheet", async ({ page }) => {
      stub(page, "A reply.");
      await signIn(page, "/programs");
      await page.locator("button.ari-copilot-spark").click();
      await box(page).focus();
      const ring = await box(page).evaluate((el) => {
        const cs = getComputedStyle(el);
        const cx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const rgb = (c: string) => {
          cx.clearRect(0, 0, 1, 1);
          cx.fillStyle = "#000";
          cx.fillStyle = c;
          cx.fillRect(0, 0, 1, 1);
          return [...cx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
        };
        const lum = (c: number[]) => {
          const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
        };
        const sheet = rgb(getComputedStyle(el.closest("#ari-copilot-panel")!).backgroundColor);
        const o = rgb(cs.outlineColor);
        const [hi, lo] = [lum(o), lum(sheet)].sort((a, b) => b - a);
        return { width: parseFloat(cs.outlineWidth), offset: parseFloat(cs.outlineOffset), same: cs.outlineColor === cs.borderTopColor, ratio: (hi + 0.05) / (lo + 0.05) };
      });
      expect(ring.width, "one ring, not heavy").toBeLessThanOrEqual(2);
      expect(ring.offset, "no gap between border and ring (that read as a double outline)").toBeLessThanOrEqual(0);
      expect(ring.same, "the border takes the ring's color").toBe(true);
      expect(ring.ratio, "ring contrast").toBeGreaterThanOrEqual(3);
    });
  });
}

// Lance's iPhone (Dec 14): Back and the offer button drew over the reply text because the scroll area's items shrank into each other.
const LONG_REPLY = "Here is how those programs compare on pay and on where people went next. ".repeat(10);
for (const h of [844, 500]) {
  test.describe(`sheet items at 390x${h}`, () => {
    test.use({ viewport: { width: 390, height: h }, hasTouch: true, isMobile: true });
    test("a long reply, Back and an offer: no item overlaps another, and only the reply area scrolls", async ({ page }) => {
      const act = { label: "Open Browse", doing: "Ari is opening Browse…", href: null, picks: ["prog-cashout-crew", "prog-night-aide"] };
      await page.route("**/api/copilot", (route: Route) =>
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ kind: "ok", reply: LONG_REPLY, action: act, offer: { ...act, href: "/programs" }, source: "model" }) }),
      );
      await signIn(page, "/flyer-drop");
      await page.locator("button.ari-copilot-spark").click();
      await box(page).fill("compare these");
      await bubble(page).getByRole("button", { name: "Send" }).click();
      await expect(bubble(page).getByRole("button", { name: "Open Browse" })).toBeVisible();
      await expect(bubble(page).getByRole("button", { name: "Back", exact: true })).toBeVisible();
      if (SHOT_DIR) await page.screenshot({ path: path.join(SHOT_DIR, `390x${h}-flyerdrop-long-reply-back-offer.png`) });
      const items = await page.evaluate(() => {
        const scroll = document.querySelector("[data-copilot-scroll]")!;
        const out: { name: string; x: number; y: number; w: number; h: number }[] = [];
        for (const el of scroll.querySelectorAll("p, button")) {
          const r = el.getBoundingClientRect();
          out.push({ name: (el.textContent ?? "").slice(0, 24), x: r.x, y: r.y, w: r.width, h: r.height });
        }
        return out;
      });
      expect(items.length, "reply, doing line, Back and the offer").toBeGreaterThanOrEqual(4);
      for (let i = 0; i < items.length; i++)
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i], b = items[j];
          const overlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;
          expect(overlap, `"${a.name}" overlaps "${b.name}"`).toBe(false);
        }
      const s = await page.locator("[data-copilot-scroll]").evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
      if (h === 500) expect(s.sh, "the reply area scrolls on a short screen").toBeGreaterThan(s.ch);
    });
  });
}

// Lance (Dec 14): with the keyboard up (about 500 px visible on an iPhone) the reply shows at least ~120 px and Back and the offer need no scrolling.
test.describe("sheet with the keyboard up", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("up to ~90% of the room above the keyboard; reply >= 120 px; Back and the offer visible without scrolling; no keyboard keeps the 40% cap", async ({ page }) => {
    const act = { label: "Open Browse", doing: "Ari is opening Browse…", href: null, picks: ["prog-cashout-crew", "prog-night-aide"] };
    await page.route("**/api/copilot", (route: Route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ kind: "ok", reply: LONG_REPLY.slice(0, 215), action: act, offer: { ...act, href: "/programs" }, source: "model" }) }),
    );
    await fakeViewport(page);
    await signIn(page, "/flyer-drop");
    await page.locator("button.ari-copilot-spark").click();
    await box(page).fill("compare these");
    await bubble(page).getByRole("button", { name: "Send" }).click();
    await expect(bubble(page).getByRole("button", { name: "Open Browse" })).toBeVisible();
    const H = 844;
    const sheetH = async () => (await bubble(page).boundingBox())!.height;
    const noKb = await sheetH();
    expect(noKb, "today's cap without a keyboard").toBeLessThanOrEqual(H * 0.4 + 2);
    await setVV(page, 500); // keyboard up: 500 px visible
    await expect.poll(sheetH, "grows with the keyboard up").toBeGreaterThan(noKb + 40);
    const h = await sheetH();
    expect(h, "at most ~90% of the room above the keyboard").toBeLessThanOrEqual(500 * 0.9 + 2);
    const m = await page.evaluate(() => {
      const sc = document.querySelector("[data-copilot-scroll]")!.getBoundingClientRect();
      const r = (t: string) => [...document.querySelectorAll("[data-copilot-scroll] button")].find((b) => b.textContent?.trim() === t)!.getBoundingClientRect();
      return { sc: { top: sc.top, bottom: sc.bottom, h: sc.height }, back: r("Back"), offer: r("Open Browse") };
    });
    expect(m.sc.h, "the reply area shows at least ~120 px").toBeGreaterThanOrEqual(120);
    for (const b of [m.back, m.offer]) {
      expect(b.top, "Back / offer inside the visible reply area").toBeGreaterThanOrEqual(m.sc.top - 1);
      expect(b.bottom).toBeLessThanOrEqual(m.sc.bottom + 1);
    }
    if (SHOT_DIR) await page.screenshot({ path: path.join(SHOT_DIR, "390x500-keyboard-up-long-reply-back-offer.png") });
    await setVV(page, H);
    await expect.poll(sheetH, "keyboard gone: back to the 40% cap").toBeLessThanOrEqual(H * 0.4 + 2);
  });
});
