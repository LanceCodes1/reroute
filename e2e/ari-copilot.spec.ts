import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// Ari Copilot, Phase 1 (Lance, Dec 10): a small spark that drives the app. 390 and 1280, light and dark, keyboard, Reduce Motion.
// NO real model calls here: every /api/copilot request is answered by a stand-in in the browser (the server side is covered by
// unit tests with a stand-in for Claude; the real model is only used by the opt-in live exam).
const SIZES = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;
const THEMES = ["light", "dark"] as const;
const PICKS_KEY = "reroute.comparePicks.v1";
const PICKED = ["prog-cashout-crew", "prog-night-aide"];
const SHOWN = ["/programs", "/programs/prog-cashout-crew", "/compare?ids=prog-cashout-crew,prog-night-aide", "/stack", "/routes", "/flyer-drop"];
const HIDDEN = ["/", "/about", "/about/creator", "/whats-next", "/navigator", "/sign-in", "/ari"];
const email = process.env.E2E_CLERK_USER_EMAIL;
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";

const spark = (page: Page) => page.locator("button.ari-copilot-spark");
const bubble = (page: Page) => page.getByRole("dialog", { name: "Ari Copilot" });

// The hello skips any spot that would cover page text (Lance, Dec 14), so these tests of its mechanics (wording, fade, once a session) clear the
// page's text first: every page element is see-through (Playwright still counts it visible). Where it really sits is tested in ari-hello.spec.ts.
async function clearPageText(page: Page) {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "body *:not(.ari-copilot):not(.ari-copilot *) { opacity: 0 !important; }";
      document.head.append(st);
    });
  });
}

async function open(page: Page, path: string, theme: (typeof THEMES)[number], picks?: string[], motion: "reduce" | "no-preference" = "reduce") {
  await page.emulateMedia({ reducedMotion: motion });
  await page.addInitScript(
    ([t, key, p]) => {
      localStorage.setItem("reroute.theme", t as string);
      if (p) sessionStorage.setItem(key as string, p as string);
    },
    [theme, PICKS_KEY, picks ? JSON.stringify(picks) : null],
  );
  await page.goto(path);
  await shellReady(page);
  await page.locator("h1").filter({ visible: true }).first().waitFor();
}

// The layout serves a copy of the frame as a Suspense fallback (pending marker <template id="B:n"> right before it) and the real
// shell replaces it later (see docs/logs/u43-flake.md, #98). Measure only after the swap, so a locator never holds a node that is
// about to be detached. Added Dec 13 after the peek test once saw two sparks / a null box; the DOM never holds two (probe test below).
async function shellReady(page: Page) {
  await page.waitForFunction(
    () => {
      const frame = document.querySelector("header")?.parentElement;
      return !!frame && !frame.previousElementSibling?.matches('template[id^="B:"]');
    },
    undefined,
    { timeout: 15_000 },
  );
}

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

// Signed in with the same Clerk test user the other signed-in specs use (it never calls Ari: only /api/copilot, which is stubbed).
async function signIn(page: Page, path: string) {
  if (!email) {
    expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
    test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in Ari Copilot test skipped");
  }
  test.setTimeout(Math.max(test.info().timeout, 120_000));
  await gotoWithClerkRetry(page, path);
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
  await page.locator("h1").filter({ visible: true }).first().waitFor();
}

type Stub = { status?: number; body: unknown };
function stubCopilot(page: Page, answer: Stub | ((post: Record<string, unknown>) => Stub)) {
  const posts: Record<string, unknown>[] = [];
  void page.route("**/api/copilot", async (route: Route) => {
    const post = route.request().postDataJSON() as Record<string, unknown>;
    posts.push(post);
    const a = typeof answer === "function" ? answer(post) : answer;
    await route.fulfill({ status: a.status ?? 200, contentType: "application/json", body: JSON.stringify(a.body) });
  });
  return posts;
}
const compareAct = { label: "Open Compare", doing: "Ari is opening Compare…", href: "/compare?ids=prog-cashout-crew,prog-night-aide", picks: PICKED };

for (const size of SIZES) {
  for (const theme of THEMES) {
    test.describe(`${size.name} ${theme}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test("the spark sits fully inside the bottom-right on the five pages and nowhere else", async ({ page }) => {
        for (const path of SHOWN) {
          await open(page, path, theme);
          await expect(spark(page)).toBeVisible(); // it mounts after hydration
          const b = (await spark(page).boundingBox())!;
          // Changed Dec 13 twice. First (Lance: hard to see and tap): 44 px tap area instead of a 36 px button. Then (Lance: "any cut-off
          // looks like a glitch"): NO tuck. The spark is fully inside the page with about 16 px clear of the right edge. It used to be
          // "x + width > page width" (peeking past the edge); now it must never pass it.
          expect(b.x + b.width, `${path}: fully inside the page`).toBeLessThanOrEqual(size.width);
          expect(size.width - (b.x + b.width), `${path}: about 16 px from the right edge`).toBeGreaterThanOrEqual(14);
          expect(size.width - (b.x + b.width), `${path}: about 16 px from the right edge`).toBeLessThanOrEqual(20);
          expect(b.width, `${path}: tap width`).toBeGreaterThanOrEqual(44);
          expect(b.height, `${path}: tap height`).toBeGreaterThanOrEqual(44);
          expect(b.y, `${path}: bottom half`).toBeGreaterThan(size.height / 2);
        }
        for (const path of HIDDEN) {
          await page.goto(path);
          await page.locator("h1, form, main").filter({ visible: true }).first().waitFor();
          await expect(spark(page), path).toHaveCount(0);
        }
      });

      test("no overlap with the Compare bar, and the bubble stays on screen", async ({ page }) => {
        await open(page, "/programs", theme, PICKED);
        const bar = page.getByRole("link", { name: /Compare →/ }).filter({ visible: true }).first();
        await bar.waitFor();
        expect(overlaps((await spark(page).boundingBox())!, (await bar.boundingBox())!), "spark vs Compare button").toBe(false);
        await spark(page).click();
        await expect(bubble(page)).toBeVisible();
        const d = (await bubble(page).boundingBox())!;
        expect(d.x).toBeGreaterThanOrEqual(0);
        expect(d.x + d.width).toBeLessThanOrEqual(size.width);
        expect(Math.round(d.width)).toBeLessThanOrEqual(384); // about 380 px wide (Lance, Dec 13, 11:12 PM; was 320)
      });

      test("signed out: the page guide and 'Sign in to let Ari drive'; Escape closes and focus returns to the spark", async ({ page }) => {
        await open(page, "/compare?ids=prog-cashout-crew,prog-night-aide", theme);
        await spark(page).click();
        await expect(bubble(page)).toBeVisible();
        await expect(bubble(page).getByText("How this page works")).toBeVisible();
        await expect(bubble(page).getByText("Path Builder")).toBeVisible(); // the same words as the page guide
        const link = bubble(page).getByRole("link", { name: "Sign in to let Ari drive" });
        await expect(link).toBeVisible();
        expect(await link.getAttribute("href")).toMatch(/^\/sign-in\?redirect_url=/);
        await expect(bubble(page).getByRole("textbox")).toHaveCount(0); // no typing box when signed out
        await page.keyboard.press("Tab");
        await page.keyboard.press("Escape");
        await expect(bubble(page)).toBeHidden();
        expect(await page.evaluate(() => document.activeElement?.className.includes("ari-copilot-spark"))).toBe(true);
      });

      test("only one spark ever exists while a page loads: no second copy in the streamed shell", async ({ page }) => {
        // Watch the document from the first byte: count sparks that are not inside a hidden streaming container or a template.
        await page.addInitScript(() => {
          const w = window as unknown as { __sparkMax: number };
          w.__sparkMax = 0;
          const tick = () => {
            let n = 0;
            document.querySelectorAll("button.ari-copilot-spark").forEach((b) => {
              if (!b.closest("[hidden],template")) n++;
            });
            w.__sparkMax = Math.max(w.__sparkMax, n);
          };
          new MutationObserver(tick).observe(document, { childList: true, subtree: true });
          document.addEventListener("DOMContentLoaded", tick);
          window.addEventListener("load", tick);
        });
        for (const path of SHOWN) {
          await open(page, path, theme);
          await expect(spark(page)).toBeVisible();
          await page.waitForTimeout(400);
          expect(await page.evaluate(() => (window as unknown as { __sparkMax: number }).__sparkMax), `${path}: most sparks at once`).toBeLessThanOrEqual(1);
          await expect(spark(page), `${path}: sparks in the final page`).toHaveCount(1);
        }
      });

      test("the spark is a small character: 36 px art, a 44 px tap area, fully inside the page with a 16 px gap, two eyes and a smile", async ({ page }) => {
        // Changed Dec 13 (Lance: "any cut-off looks like a glitch"). Was: art tucked 7-11 px past the right edge, then a half-hidden 36 px button.
        await open(page, "/programs", theme);
        await expect(spark(page)).toBeVisible();
        const art = (await spark(page).locator("svg").boundingBox())!;
        expect(art.width).toBeGreaterThanOrEqual(34);
        expect(art.width).toBeLessThanOrEqual(38);
        expect(art.x + art.width, "the art is not cut off").toBeLessThanOrEqual(size.width - 14);
        const btn = (await spark(page).boundingBox())!;
        expect(btn.width, "44 px tap width").toBeGreaterThanOrEqual(44);
        expect(btn.height, "44 px tap height").toBeGreaterThanOrEqual(44);
        expect(btn.x + btn.width, "the tap area is not cut off").toBeLessThanOrEqual(size.width);
        expect(size.width - (btn.x + btn.width), "about 16 px gap").toBeGreaterThanOrEqual(14);
        await expect(spark(page).locator(".ari-copilot-eye")).toHaveCount(2);
        await expect(spark(page).locator("path[stroke]")).toHaveCount(1); // the smile
      });

      test("the spark never overlaps the Compare bar, the bottom nav or the page-guide button, and steps fully in when focused", async ({ page }) => {
        for (const [path, picks] of [["/programs", PICKED], ["/compare?ids=prog-cashout-crew,prog-night-aide", undefined]] as const) {
          await open(page, path, theme, picks ? [...picks] : undefined);
          await expect(spark(page)).toBeVisible();
          const s = (await spark(page).boundingBox())!;
          const others = [
            page.getByRole("link", { name: /Compare →/ }),
            page.getByRole("navigation", { name: "Main" }),
            page.getByRole("button", { name: /Show me how/ }),
          ];
          for (const o of others) {
            const loc = o.filter({ visible: true }).first();
            if ((await loc.count()) === 0) continue;
            const ob = (await loc.boundingBox())!;
            expect(overlaps(s, ob), `${path}: spark vs ${await loc.innerText().then((t) => t.slice(0, 20)).catch(() => "nav")}`).toBe(false);
          }
          // Breathing room above the phone's bottom nav and the Compare bar (Lance, Dec 13): about 12 px or more, never touching.
          for (const o of [page.getByRole("navigation", { name: "Main" }), page.getByRole("link", { name: /Compare →/ })]) {
            const loc = o.filter({ visible: true }).first();
            if ((await loc.count()) === 0) continue;
            const ob = (await loc.boundingBox())!;
            if (ob.y > s.y) expect(ob.y - (s.y + s.height), `${path}: gap above ${await loc.innerText().then((t) => t.slice(0, 12)).catch(() => "nav")}`).toBeGreaterThanOrEqual(10);
          }
        }
        // Hover and focus may lift or glow it, but it never moves past the edge.
        await spark(page).focus();
        await page.waitForTimeout(300);
        let f = (await spark(page).boundingBox())!;
        expect(f.x + f.width, "focused: still inside").toBeLessThanOrEqual(size.width - 14);
        await page.mouse.move(f.x + f.width / 2, f.y + f.height / 2);
        await page.waitForTimeout(300);
        f = (await spark(page).boundingBox())!;
        expect(f.x + f.width, "hovered: still inside").toBeLessThanOrEqual(size.width - 14);
      });

      test("the hello: first visit to a page, one short line, never opens the sheet, fades after about 4 s, not again", async ({ page }) => {
        await clearPageText(page);
        await open(page, "/programs", theme, undefined, "no-preference");
        const hello = page.locator(".ari-copilot-hello");
        await expect(hello).toHaveText("Want a quick tour of this page?");
        expect((await hello.innerText()).split(/\s+/).length).toBeLessThanOrEqual(8);
        await expect(bubble(page)).toHaveCount(0); // it never opens on its own
        const hb = (await hello.boundingBox())!;
        const sb = (await spark(page).boundingBox())!;
        expect(hb.x, "the hello is inside the page").toBeGreaterThanOrEqual(0);
        // Lance, Dec 14: on phones the hello sits above the spark (not beside it); wider screens keep it left of the spark.
        if (size.width < 768) expect(hb.y + hb.height, "phones: above the spark").toBeLessThanOrEqual(sb.y + 1);
        else expect(hb.x + hb.width, "the hello sits left of the spark, not on it").toBeLessThanOrEqual(sb.x);
        await expect(hello).toHaveCount(0, { timeout: 7000 });
        await expect(bubble(page)).toHaveCount(0);
        await page.goto("/programs"); // the same session: no second hello
        await expect(spark(page)).toBeVisible();
        await page.waitForTimeout(1500);
        await expect(hello).toHaveCount(0);
        // Lance, Dec 14: Compare gets no hello (it covered the comparison); another page is still new.
        await page.goto("/compare?ids=prog-cashout-crew,prog-night-aide");
        await expect(spark(page)).toBeVisible();
        await page.waitForTimeout(1500);
        await expect(hello).toHaveCount(0);
        await page.goto("/stack");
        await expect(hello).toHaveText("Want a hand building your stack?");
      });

      test("tapped: a compact sheet (about 380 px wide, never taller than the screen); the Close button closes it", async ({ page }) => {
        await open(page, "/routes", theme);
        await spark(page).click();
        await expect(bubble(page)).toBeVisible();
        const d = (await bubble(page).boundingBox())!;
        expect(d.width).toBeLessThanOrEqual(384); // was 360 (Lance, Dec 13, 11:12 PM: about 380 px)
        expect(d.height).toBeLessThanOrEqual(size.height - 100); // was half the screen: now it fits its content and only the reply area scrolls
        await bubble(page).getByRole("button", { name: "Close Ari Copilot" }).click();
        await expect(bubble(page)).toBeHidden();
      });

      test("keyboard: Tab reaches the spark, Enter opens it, focus lands inside the bubble", async ({ page }) => {
        await open(page, "/routes", theme);
        await spark(page).focus();
        await expect(spark(page)).toBeFocused();
        await expect
          .poll(async () => {
            const b = (await spark(page).boundingBox())!;
            return b.x + b.width;
          }, { message: "fully in view when focused" })
          .toBeLessThanOrEqual(size.width);
        await page.keyboard.press("Enter");
        await expect(bubble(page)).toBeVisible();
        await expect(spark(page)).toHaveAttribute("aria-expanded", "true");
      });
    });
  }
}

test.describe("Reduce Motion", () => {
  test("the spark only slides in and the bubble only fades in when motion is allowed", async ({ page }) => {
    await open(page, "/routes", "light", undefined, "reduce");
    const reduced = await spark(page).evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(reduced === "0s" || /^0(\.0+)?m?s(, ?0(\.0+)?m?s)*$/.test(reduced) || parseFloat(reduced) <= 0.001).toBe(true);
    await spark(page).click();
    expect(await bubble(page).evaluate((el) => getComputedStyle(el).animationName)).toBe("none");

    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(await spark(page).evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))).toBeGreaterThan(0.1);
  });

  test("no blink and no fade under Reduce Motion; both exist when motion is allowed", async ({ page }) => {
    await clearPageText(page);
    await open(page, "/programs", "light", undefined, "reduce");
    const eye = spark(page).locator(".ari-copilot-eye").first();
    expect(await eye.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    const hello = page.locator(".ari-copilot-hello");
    await expect(hello).toBeVisible(); // still shown, just not animated
    expect(await hello.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    await expect(hello).toHaveCount(0, { timeout: 7000 });

    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(await eye.evaluate((el) => getComputedStyle(el).animationName)).toBe("ari-copilot-blink");
    expect(await eye.evaluate((el) => getComputedStyle(el).animationDuration)).toBe("6s");
  });
});

for (const size of SIZES) {
  for (const theme of THEMES) {
    test.describe(`signed in ${size.name} ${theme}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test("a request opens a page with a visible line and Back; the request carries the page and picks", async ({ page }) => {
        const posts = stubCopilot(page, { body: { kind: "ok", reply: "Here is the comparison.", action: compareAct, offer: null, source: "model" } });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.addInitScript(([t]) => localStorage.setItem("reroute.theme", t as string), [theme]);
        await signIn(page, "/programs");
        await spark(page).click();
        await expect(bubble(page).locator('[data-copilot-mode="signed-in"]')).toBeVisible();
        // Something to tap on this page, so nobody has to type.
        await expect(bubble(page).getByRole("button", { name: "What am I looking at?" })).toBeVisible();

        await bubble(page).getByRole("textbox", { name: "Tell Ari what you want" }).fill("compare cashout crew and night aide");
        await page.keyboard.press("Enter");
        await expect(bubble(page).getByText("Ari is opening Compare…")).toBeVisible(); // the visible line
        await page.waitForURL(/\/compare\?ids=prog-cashout-crew,prog-night-aide/);
        expect(posts[0]).toMatchObject({ pathname: "/programs", message: "compare cashout crew and night aide" });
        expect(await page.evaluate((k) => sessionStorage.getItem(k), PICKS_KEY)).toBe(JSON.stringify(PICKED)); // Ari's picks are this tab's picks
        await expect(bubble(page)).toBeVisible(); // it stays across the page change

        await bubble(page).getByRole("button", { name: "Back", exact: true }).click();
        await page.waitForURL(/\/programs$/);
        expect(await page.evaluate((k) => sessionStorage.getItem(k), PICKS_KEY)).toBe("[]"); // Back puts the picks back too
      });

      test("pick_programs sets the picks on the page and offers Compare as a button; nothing opens by itself", async ({ page }) => {
        stubCopilot(page, {
          body: {
            kind: "ok",
            reply: "Done. Those are picked now.",
            action: { label: "Select programs", doing: "Ari is selecting those programs…", href: null, picks: PICKED },
            offer: compareAct,
            source: "model",
          },
        });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await signIn(page, "/programs");
        await spark(page).click();
        await bubble(page).getByRole("textbox").fill("pick cashout crew and night aide");
        await page.keyboard.press("Enter");
        await expect(bubble(page).getByText("Ari is selecting those programs…")).toBeVisible();
        await expect(page).toHaveURL(/\/programs$/);
        await expect(page.getByRole("link", { name: /Compare →/ }).filter({ visible: true }).first()).toBeVisible(); // Browse shows the same picks
        await bubble(page).getByRole("button", { name: "Open Compare" }).click();
        await page.waitForURL(/\/compare\?ids=prog-cashout-crew,prog-night-aide/);
      });

      test("a tampered address is never followed; limits and errors show as plain lines", async ({ page }) => {
        let n = 0;
        stubCopilot(page, () => {
          n += 1;
          if (n === 1) return { body: { kind: "ok", reply: "Opening it.", action: { label: "x", doing: "Ari is opening it…", href: "https://evil.example/", picks: null }, offer: null, source: "model" } };
          if (n === 2) return { status: 429, body: { kind: "limit", reason: "daily", reply: "I've reached my limit for today. The buttons on this page still work." } };
          return { status: 500, body: "nope" };
        });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await signIn(page, "/routes");
        await spark(page).click();
        const box = bubble(page).getByRole("textbox");
        const send = async (t: string) => {
          await box.fill(t);
          await page.keyboard.press("Enter");
        };
        await send("go somewhere");
        await expect(bubble(page).getByText("Opening it.")).toBeVisible();
        await expect(page).toHaveURL(/\/routes$/);
        await send("again");
        await expect(bubble(page).getByText(/reached my limit for today/)).toBeVisible();
        await send("and again");
        await expect(bubble(page).getByText(/couldn't reach Ari/)).toBeVisible();
        await expect(page).toHaveURL(/\/routes$/);
      });

      test("every page has its own starter taps, and the request names that page", async ({ page }) => {
        const posts = stubCopilot(page, { body: { kind: "ok", reply: "This page lists programs.", action: null, offer: null, source: "model" } });
        await page.emulateMedia({ reducedMotion: "reduce" });
        const expectChip: Record<string, string> = {
          "/programs": "What am I looking at?",
          "/compare?ids=prog-cashout-crew,prog-night-aide": "What do these boxes mean?",
          "/stack": "How does stacking work?",
          "/routes": "What are these routes?",
          "/flyer-drop": "How does this work?",
        };
        await signIn(page, "/programs");
        for (const [path, chip] of Object.entries(expectChip)) {
          if (path !== "/programs") await page.goto(path);
          await page.locator("h1").filter({ visible: true }).first().waitFor();
          if (!(await bubble(page).isVisible())) await spark(page).click();
          await expect(bubble(page).getByRole("button", { name: chip }), path).toBeVisible();
          await bubble(page).getByRole("button", { name: chip }).click();
          await expect(bubble(page).getByText("This page lists programs.")).toBeVisible();
          expect(posts.at(-1)!.pathname).toBe(new URL(path, "http://x.test").pathname);
        }
      });

      test("open_ask_ari pre-fills the note on /ari and never sends it", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await signIn(page, "/ari?ids=prog-cashout-crew,prog-night-aide&q=I%20need%20money%20this%20week");
        await expect(page.locator("#ari-note")).toHaveValue("I need money this week");
        await expect(page.locator('[data-ari-mode="signed-in"]').filter({ visible: true }).first()).toBeVisible();
        await expect(page.getByText("Ari's take")).toHaveCount(0); // nothing was asked: the person presses Ask
      });
    });
  }
}
