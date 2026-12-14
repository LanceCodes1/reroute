import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { PREVIEW_STATE_FILE } from "../../src/lib/previewBypass";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "../helpers/clerkRetry";

// Demo video capture (Lance, Dec 13). Recording only: opt-in with CAPTURE=1, never part of the smoke. Dark theme,
// 1920x1080, one clip per shot at a steady human pace. Shots 1-4 and 6 are signed out; 5 and 7 use the smoke test user
// (Clerk testing helper, signed in outside the recording). Nothing is submitted or saved, and Admin is never opened.
// Shots 3-8 are at 125% (CSS zoom on <html>, see newShot) so body text reads on a phone. The *-light shots are Lance's
// Dec 14 re-record in light mode.
// Clips go outside the repo (never committed): ~/Projects/reroute-video-capture/.
// Run: CAPTURE=1 SMOKE_URL=https://reroute-git-b-demo-record-lance-codes-1.vercel.app npx playwright test e2e/capture --workers=1
const capture = process.env.CAPTURE === "1";
const OUT = join(homedir(), "Projects", "reroute-video-capture");
const SIZE = { width: 1920, height: 1080 };
const COMPARE = ["CashOut Crew", "Overnight Resident Aide", "Peer Support Specialist Scholarship"];
const COMPARE_URL = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const AUTH_STATE = "node_modules/.cache/reroute-e2e/capture-auth.json"; // session cookies: git-ignored, deleted after the run
const email = process.env.E2E_CLERK_USER_EMAIL;

test.describe.configure({ mode: "serial" });
test.skip(!capture, "Opt-in only: set CAPTURE=1 to record the demo clips.");
test.setTimeout(300_000);

const hold = (page: Page, ms: number) => page.waitForTimeout(ms);

// A slow, even scroll (about 300 px a second), like a person reading.
async function slowScroll(page: Page, px: number, pxPerSec = 300) {
  const step = 5;
  const steps = Math.round(Math.abs(px) / step);
  const wait = Math.round((step / pxPerSec) * 1000);
  for (let i = 0; i < steps; i++) {
    await page.evaluate((d) => window.scrollBy(0, d), Math.sign(px) * step);
    await page.waitForTimeout(wait);
  }
}
async function slowScrollTo(page: Page, y: number, pxPerSec = 300) {
  const now = await page.evaluate(() => window.scrollY);
  await slowScroll(page, y - now, pxPerSec);
}
const bottom = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);

// Sign the smoke test user in once, in a context that is NOT recorded, and keep its cookies for the signed-in shots.
async function signedInState(browser: Browser): Promise<string> {
  if (existsSync(AUTH_STATE)) return AUTH_STATE;
  expect(email, "shots 5 and 7 need E2E_CLERK_USER_EMAIL (the smoke test user)").toBeTruthy();
  const ctx = await browser.newContext({ storageState: existsSync(PREVIEW_STATE_FILE) ? PREVIEW_STATE_FILE : undefined });
  const page = await ctx.newPage();
  await gotoWithClerkRetry(page, "/programs");
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
  await ctx.storageState({ path: AUTH_STATE });
  await ctx.close();
  return AUTH_STATE;
}

// Nothing in frame may show the account's email or Clerk's "Development mode" badge.
async function nothingPrivate(page: Page) {
  await expect(page.getByText(/Development mode/i).filter({ visible: true }), "Development mode badge").toHaveCount(0);
  if (email) await expect(page.getByText(email).filter({ visible: true }), "the account email").toHaveCount(0);
}

// Zoom (Lance, Dec 14): the page is always a 1920x1080 viewport at device scale 1, recorded at 1920x1080, so it fills the
// frame. The 125% size is CSS zoom on <html>, set by an init script before the first paint and never changed mid-clip.
// Theme is forced per shot (localStorage + colorScheme), never the Mac's setting.
async function newShot(
  browser: Browser,
  opts: { zoom?: boolean; auth?: string; theme?: "dark" | "light" } = {},
): Promise<{ ctx: BrowserContext; page: Page }> {
  const theme = opts.theme ?? "dark";
  const ctx = await browser.newContext({
    viewport: SIZE,
    screen: SIZE,
    deviceScaleFactor: 1,
    colorScheme: theme,
    reducedMotion: "no-preference",
    storageState: opts.auth ?? (existsSync(PREVIEW_STATE_FILE) ? PREVIEW_STATE_FILE : undefined),
    recordVideo: { dir: join(OUT, ".raw"), size: SIZE },
  });
  const host = new URL(process.env.SMOKE_URL ?? "http://localhost:3000").hostname;
  // Hide the Vercel toolbar three ways: its cookie, its documented skip header (preview host only), and a CSS fallback.
  await ctx.addCookies([{ name: "__vercel_toolbar", value: "0", domain: host, path: "/" }]);
  await ctx.route((u) => u.hostname === host, (route) => route.continue({ headers: { ...route.request().headers(), "x-vercel-skip-toolbar": "1" } }));
  // The cookie and header didn't stop the toolbar's right-edge handle under the test runner; its script never loads here.
  await ctx.route("https://vercel.live/**", (route) => route.abort());
  await ctx.addInitScript(
    ([t, zoom]) => {
      try {
        localStorage.setItem("reroute.theme", t as string);
      } catch {}
      if (zoom) document.documentElement.style.setProperty("zoom", "1.25");
      const css =
        "vercel-live-feedback, #vercel-live-feedback, [data-vercel-toolbar], vercel-toolbar, .cl-internal-b3fm6y, [class*='cl-devModeBadge'] { display: none !important; }";
      const add = () => {
        const s = document.createElement("style");
        s.textContent = css;
        document.head.appendChild(s);
      };
      if (document.head) add();
      else document.addEventListener("DOMContentLoaded", add);
    },
    [theme, !!opts.zoom] as const,
  );
  return { ctx, page: await ctx.newPage() };
}

// Scroll slowly until the element's top sits at `frac` of the window height (or the page ends). Measured from the
// element itself each step, so it works the same with CSS zoom.
async function slowScrollToElement(page: Page, sel: string, frac = 0.15, pxPerSec = 300) {
  const step = 5;
  const wait = Math.round((step / pxPerSec) * 1000);
  for (let i = 0; i < 2000; i++) {
    const moved = await page.evaluate(
      ([s, f, d]) => {
        const el = document.querySelector(s as string);
        if (!el) return false;
        if (el.getBoundingClientRect().top <= window.innerHeight * (f as number)) return false;
        const before = window.scrollY;
        window.scrollBy(0, d as number);
        return window.scrollY !== before;
      },
      [sel, frac, step] as const,
    );
    if (!moved) return;
    await page.waitForTimeout(wait);
  }
}

// Close the context (finishes the video), save it under its shot name, and note the length for the report.
const LENGTHS = join(OUT, "lengths.json");
const lengths: Record<string, number> = existsSync(LENGTHS) ? JSON.parse(readFileSync(LENGTHS, "utf8")) : {}; // a one-shot rerun keeps the others
async function finish(name: string, ctx: BrowserContext, page: Page, started: number) {
  const video = page.video();
  await ctx.close();
  lengths[name] = Math.round((Date.now() - started) / 100) / 10;
  await video!.saveAs(join(OUT, `${name}.webm`));
  writeFileSync(LENGTHS, JSON.stringify(lengths, null, 2));
}
const midShot = (page: Page, name: string) => page.screenshot({ path: join(OUT, ".mid", `${name}.png`) });

test.afterAll(() => rmSync(AUTH_STATE, { force: true })); // never keep the session cookies

test.beforeAll(() => {
  mkdirSync(join(OUT, ".raw"), { recursive: true });
  mkdirSync(join(OUT, ".mid"), { recursive: true });
});

test("shot 1: landing hero, then the story", async ({ browser }) => {
  const { ctx, page } = await newShot(browser);
  const t = Date.now();
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("h1").first()).toBeVisible();
  await hold(page, 4000);
  const end = await bottom(page);
  await slowScrollTo(page, end / 2);
  await midShot(page, "shot1-landing");
  await hold(page, 2000);
  await slowScrollTo(page, end);
  await hold(page, 2500);
  await finish("shot1-landing", ctx, page, t);
});

test("shot 2: Browse, the program cards", async ({ browser }) => {
  const { ctx, page } = await newShot(browser);
  const t = Date.now();
  await page.goto("/programs", { waitUntil: "load" });
  await expect(page.getByRole("checkbox", { name: `Compare ${COMPARE[0]}` })).toBeVisible();
  await hold(page, 2500);
  const end = await bottom(page);
  await slowScrollTo(page, end / 2, 250);
  await midShot(page, "shot2-browse");
  await hold(page, 2000);
  await slowScrollTo(page, end, 250);
  await hold(page, 2500);
  await finish("shot2-browse", ctx, page, t);
});

test("shot 3: pick three programs, open Compare", async ({ browser }) => {
  const { ctx, page } = await newShot(browser, { zoom: true });
  const t = Date.now();
  await page.goto("/programs", { waitUntil: "load" });
  await hold(page, 2000);
  for (const [i, name] of COMPARE.entries()) {
    const box = page.getByRole("checkbox", { name: `Compare ${name}` });
    const y = await box.evaluate((el) => el.getBoundingClientRect().top + window.scrollY - window.innerHeight / 2);
    await slowScrollTo(page, Math.max(0, y), 400);
    await hold(page, 1200);
    await box.hover();
    await hold(page, 500);
    await box.check();
    await hold(page, 1800);
    if (i === 1) await midShot(page, "shot3-pick");
  }
  const open = page.getByRole("link", { name: "Compare →" });
  await expect(open).toBeVisible();
  await open.hover();
  await hold(page, 1500);
  await open.click();
  await page.waitForURL(/\/compare\?/);
  await page.waitForLoadState("load");
  await hold(page, 3000);
  await finish("shot3-pick", ctx, page, t);
});

test("shot 4: Compare boxes, chart and takeaway, How to read this", async ({ browser }) => {
  const { ctx, page } = await newShot(browser, { zoom: true });
  const t = Date.now();
  // The same three as shot 3 (the nav's "Compare example" link opens these ids), straight to Compare.
  await page.goto(COMPARE_URL, { waitUntil: "load" });
  await expect(page.locator("[data-chart-takeaway]").first()).toBeAttached();
  await hold(page, 3500);
  const howTo = page.getByRole("button", { name: "How to read this" });
  const takeaway = page.locator("[data-chart-takeaway]").first();
  const y = await takeaway.evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 80);
  await slowScrollTo(page, Math.max(0, y), 250);
  await hold(page, 3000);
  await midShot(page, "shot4-compare");
  await howTo.scrollIntoViewIfNeeded();
  await howTo.hover();
  await hold(page, 800);
  await howTo.click();
  await expect(page.getByRole("heading", { name: "How to read this chart" })).toBeVisible();
  await hold(page, 4000);
  await page.getByRole("button", { name: "Close" }).click();
  await hold(page, 2500);
  await finish("shot4-compare", ctx, page, t);
});

test("shot 5: Send a flyer, tap the Bridgeway sample, stop on the filled reading", async ({ browser }) => {
  const auth = await signedInState(browser);
  const { ctx, page } = await newShot(browser, { zoom: true, auth });
  // Never send: any POST to the page itself (the form's server action) is blocked. Only the reading (/api/flyer-drop) runs.
  await page.route("**/flyer-drop**", (route) => {
    const r = route.request();
    return r.method() === "POST" && new URL(r.url()).pathname === "/flyer-drop" ? route.abort() : route.fallback();
  });
  const t = Date.now();
  await page.goto("/flyer-drop", { waitUntil: "load" });
  const card = page.locator('[data-sample-flyer="bridgeway"]');
  await expect(card).toBeVisible({ timeout: 20_000 });
  await nothingPrivate(page);
  await hold(page, 2000);
  const y = await card.evaluate((el) => el.getBoundingClientRect().top + window.scrollY - window.innerHeight / 3);
  await slowScrollTo(page, Math.max(0, y), 300);
  await hold(page, 1500);
  await card.hover();
  await hold(page, 800);
  await card.click();
  const notice = page.locator("[data-form-notice]").filter({ visible: true });
  await expect(notice).toBeVisible({ timeout: 60_000 });
  const ny = await notice.evaluate((el) => el.getBoundingClientRect().top + window.scrollY - 120);
  await slowScrollTo(page, Math.max(0, ny), 300);
  await hold(page, 2000);
  await midShot(page, "shot5-flyer");
  await slowScroll(page, 500, 200);
  await hold(page, 3000);
  await nothingPrivate(page);
  await finish("shot5-flyer", ctx, page, t);
});

test("shot 6: Build my stack, the check now plus the training", async ({ browser }) => {
  const { ctx, page } = await newShot(browser, { zoom: true });
  const t = Date.now();
  await page.goto("/stack", { waitUntil: "load" });
  const a = page.locator("#stack-a-program");
  await expect(a).toBeVisible();
  await hold(page, 2000);
  await a.hover();
  await hold(page, 600);
  await a.selectOption({ label: "CashOut Crew" });
  await hold(page, 1800);
  const b = page.locator("#stack-b-program");
  await b.hover();
  await hold(page, 600);
  await b.selectOption({ label: "Peer Support Specialist Scholarship" });
  const result = page.locator("article[aria-labelledby='stack-result']");
  await expect(result).toBeVisible();
  await hold(page, 1500);
  const y = await result.evaluate((el) => el.getBoundingClientRect().top + window.scrollY - 90);
  await slowScrollTo(page, Math.max(0, y), 300);
  await hold(page, 2500);
  await midShot(page, "shot6-stack");
  await slowScroll(page, 400, 200);
  await hold(page, 3000);
  await finish("shot6-stack", ctx, page, t);
});

test("shot 7: Ari typed on Compare (voice Off, no mic)", async ({ browser }) => {
  const auth = await signedInState(browser);
  const { ctx, page } = await newShot(browser, { zoom: true, auth });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("reroute.ariVoice.v1", "off"); // voice Off, as the default
      // The three picks, as if checked on Browse: Ari reads the tab's picks, not the Compare URL.
      sessionStorage.setItem("reroute.comparePicks.v1", JSON.stringify(["prog-cashout-crew", "prog-night-aide", "prog-peer-support"]));
    } catch {}
  });
  const t = Date.now();
  await page.goto(COMPARE_URL, { waitUntil: "load" });
  const spark = page.locator("button.ari-copilot-spark");
  await expect(spark).toBeVisible({ timeout: 20_000 });
  await nothingPrivate(page);
  await hold(page, 1500);
  await spark.hover();
  await hold(page, 500);
  await spark.click();
  const sheet = page.getByRole("dialog", { name: "Ari Copilot" });
  const box = sheet.getByRole("textbox");
  await expect(box).toBeVisible();
  await hold(page, 800);
  // Lance, Dec 14: type "What am I looking at?"; the fallback take (ARI_CHIP=1) taps the chip instead of typing.
  if (process.env.ARI_CHIP === "1") {
    const chip = sheet.getByRole("button", { name: "Compare the programs I picked" });
    await chip.hover();
    await hold(page, 800);
    await chip.click();
  } else {
    await box.pressSequentially("What am I looking at?", { delay: 60 });
    await hold(page, 600);
    await sheet.getByRole("button", { name: "Send" }).click();
  }
  await expect(sheet.locator("[data-copilot-reply]")).toBeVisible({ timeout: 45_000 });
  console.log(`ARI REPLY: ${await sheet.locator("[data-copilot-reply]").innerText()}`); // for Lance's report (recording only)
  expect(new URL(page.url()).pathname, "Ari should answer on Compare, not drive away").toBe("/compare");
  await hold(page, 1000);
  await midShot(page, "shot7-ari");
  await hold(page, 3000);
  await nothingPrivate(page);
  await finish("shot7-ari", ctx, page, t);
});

// Light re-record (Lance, Dec 14): run with -g "light|darkmode".
test("shot4-compare-light: the demo trio on Compare, top boxes then Where it led", async ({ browser }) => {
  const { ctx, page } = await newShot(browser, { zoom: true, theme: "light" });
  const t = Date.now();
  await page.goto(COMPARE_URL, { waitUntil: "load" });
  await expect(page.getByText("Where it led").first()).toBeVisible();
  await hold(page, 4000);
  await page.evaluate(() => {
    const h = [...document.querySelectorAll("*")].find((e) => e.childElementCount === 0 && e.textContent?.trim() === "Where it led");
    h?.closest("div[class*='rounded']")?.setAttribute("data-capture-where", "");
  });
  await slowScrollToElement(page, "[data-capture-where]", 0.3, 250);
  await hold(page, 1000);
  await midShot(page, "shot4-compare-light");
  await hold(page, 3200);
  await finish("shot4-compare-light", ctx, page, t);
});

test("shot7-ari-light: Ari on Compare answers 'What am I looking at?'", async ({ browser }) => {
  const auth = await signedInState(browser);
  const { ctx, page } = await newShot(browser, { zoom: true, auth, theme: "light" });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("reroute.ariVoice.v1", "off");
      sessionStorage.setItem("reroute.comparePicks.v1", JSON.stringify(["prog-cashout-crew", "prog-night-aide", "prog-peer-support"]));
    } catch {}
  });
  const t = Date.now();
  await page.goto(COMPARE_URL, { waitUntil: "load" });
  const spark = page.locator("button.ari-copilot-spark");
  await expect(spark).toBeVisible({ timeout: 20_000 });
  await nothingPrivate(page);
  await hold(page, 1500);
  await spark.hover();
  await hold(page, 500);
  await spark.click();
  const sheet = page.getByRole("dialog", { name: "Ari Copilot" });
  const box = sheet.getByRole("textbox");
  await expect(box).toBeVisible();
  await hold(page, 800);
  await box.pressSequentially("What am I looking at?", { delay: 60 });
  await hold(page, 600);
  await sheet.getByRole("button", { name: "Send" }).click();
  await expect(sheet.locator("[data-copilot-reply]")).toBeVisible({ timeout: 45_000 });
  console.log(`ARI REPLY: ${await sheet.locator("[data-copilot-reply]").innerText()}`);
  expect(new URL(page.url()).pathname, "Ari should answer on Compare, not drive away").toBe("/compare");
  await hold(page, 1000);
  await midShot(page, "shot7-ari-light");
  await hold(page, 3000);
  await nothingPrivate(page);
  await finish("shot7-ari-light", ctx, page, t);
});

test("shot6-stack-light: Build my stack, CashOut Crew plus Peer Support", async ({ browser }) => {
  const { ctx, page } = await newShot(browser, { zoom: true, theme: "light" });
  const t = Date.now();
  await page.goto("/stack", { waitUntil: "load" });
  const a = page.locator("#stack-a-program");
  await expect(a).toBeVisible();
  await hold(page, 2000);
  await a.hover();
  await hold(page, 600);
  await a.selectOption({ label: "CashOut Crew" });
  await hold(page, 1800);
  const b = page.locator("#stack-b-program");
  await b.hover();
  await hold(page, 600);
  await b.selectOption({ label: "Peer Support Specialist Scholarship" });
  await expect(page.locator("#stack-result")).toBeVisible();
  await hold(page, 1500);
  await slowScrollToElement(page, "#stack-result", 0.12, 250);
  await hold(page, 2000);
  await midShot(page, "shot6-stack-light");
  await hold(page, 2500);
  await finish("shot6-stack-light", ctx, page, t);
});

test("shot5-flyer-light: the sample tray, tap Bridgeway, stop on the filled reading", async ({ browser }) => {
  const auth = await signedInState(browser);
  const { ctx, page } = await newShot(browser, { zoom: true, auth, theme: "light" });
  // Never send: any POST to the page itself (the form's server action) is blocked. Only the reading (/api/flyer-drop) runs.
  await page.route("**/flyer-drop**", (route) => {
    const r = route.request();
    return r.method() === "POST" && new URL(r.url()).pathname === "/flyer-drop" ? route.abort() : route.fallback();
  });
  const t = Date.now();
  await page.goto("/flyer-drop", { waitUntil: "load" });
  const card = page.locator('[data-sample-flyer="bridgeway"]');
  await expect(card).toBeVisible({ timeout: 20_000 });
  await nothingPrivate(page);
  await hold(page, 1500);
  await page.evaluate(() => {
    const el = document.querySelector('[data-sample-flyer="bridgeway"]');
    (el?.closest("section") ?? el?.parentElement)?.setAttribute("data-capture-tray", "");
  });
  await slowScrollToElement(page, "[data-capture-tray]", 0.2, 300);
  await hold(page, 5000);
  await card.hover();
  await hold(page, 800);
  await card.click();
  const notice = page.locator("[data-form-notice]").filter({ visible: true });
  await expect(notice).toBeVisible({ timeout: 60_000 });
  await slowScrollToElement(page, "[data-form-notice]", 0.12, 300);
  await hold(page, 1500);
  await midShot(page, "shot5-flyer-light");
  await hold(page, 3000);
  await nothingPrivate(page);
  await finish("shot5-flyer-light", ctx, page, t);
});

test("shot8-darkmode: on Compare, the theme toggle goes light to dark", async ({ browser }) => {
  const { ctx, page } = await newShot(browser, { zoom: true, theme: "light" });
  const t = Date.now();
  await page.goto(COMPARE_URL, { waitUntil: "load" });
  const toggle = page.getByRole("button", { name: "Dark mode" });
  await expect(toggle).toBeVisible();
  await hold(page, 1000);
  await toggle.hover();
  await hold(page, 400);
  await toggle.click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await hold(page, 600);
  await midShot(page, "shot8-darkmode");
  await hold(page, 1400);
  await finish("shot8-darkmode", ctx, page, t);
});
