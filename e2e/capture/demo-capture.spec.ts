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
// Shots 3-7 are at 125% (a 1536x864 page at device scale 1.25, still 1920x1080 pixels) so body text reads on a phone.
// Clips go outside the repo (never committed): ~/Projects/reroute-video-capture/.
// Run: CAPTURE=1 SMOKE_URL=https://reroute-git-b-demo-record-lance-codes-1.vercel.app npx playwright test e2e/capture --workers=1
const capture = process.env.CAPTURE === "1";
const OUT = join(homedir(), "Projects", "reroute-video-capture");
const SIZE = { width: 1920, height: 1080 };
const ZOOMED = { width: 1536, height: 864 }; // x 1.25 = 1920x1080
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

async function newShot(browser: Browser, opts: { zoom?: boolean; auth?: string } = {}): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({
    viewport: opts.zoom ? ZOOMED : SIZE,
    screen: opts.zoom ? ZOOMED : SIZE,
    deviceScaleFactor: opts.zoom ? 1.25 : 1,
    colorScheme: "dark",
    reducedMotion: "no-preference",
    storageState: opts.auth ?? (existsSync(PREVIEW_STATE_FILE) ? PREVIEW_STATE_FILE : undefined),
    recordVideo: { dir: join(OUT, ".raw"), size: SIZE },
  });
  const host = new URL(process.env.SMOKE_URL ?? "http://localhost:3000").hostname;
  // Hide the Vercel toolbar three ways: its cookie, its documented skip header (preview host only), and a CSS fallback.
  await ctx.addCookies([{ name: "__vercel_toolbar", value: "0", domain: host, path: "/" }]);
  await ctx.route((u) => u.hostname === host, (route) => route.continue({ headers: { ...route.request().headers(), "x-vercel-skip-toolbar": "1" } }));
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("reroute.theme", "dark");
    } catch {}
    const css =
      "vercel-live-feedback, #vercel-live-feedback, [data-vercel-toolbar], vercel-toolbar, .cl-internal-b3fm6y, [class*='cl-devModeBadge'] { display: none !important; }";
    const add = () => {
      const s = document.createElement("style");
      s.textContent = css;
      document.head.appendChild(s);
    };
    if (document.head) add();
    else document.addEventListener("DOMContentLoaded", add);
  });
  return { ctx, page: await ctx.newPage() };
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
