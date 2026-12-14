import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { PREVIEW_STATE_FILE } from "../../src/lib/previewBypass";

// Demo video capture (Lance, Dec 13). Recording only: opt-in with CAPTURE=1, never part of the smoke. Signed out, dark
// theme, 1920x1080, one clip per shot at a steady human pace. Nothing is signed in, submitted or opened on Admin.
// Clips go outside the repo (never committed): ~/Projects/reroute-video-capture/.
// Run: CAPTURE=1 SMOKE_URL=https://reroute-git-b-demo-record-lance-codes-1.vercel.app npx playwright test e2e/capture --workers=1
const capture = process.env.CAPTURE === "1";
const OUT = join(homedir(), "Projects", "reroute-video-capture");
const SIZE = { width: 1920, height: 1080 };
const COMPARE = ["CashOut Crew", "Overnight Resident Aide", "Peer Support Specialist Scholarship"];

test.describe.configure({ mode: "serial" });
test.skip(!capture, "Opt-in only: set CAPTURE=1 to record the demo clips.");
test.setTimeout(240_000);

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

async function newShot(browser: Browser): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({
    viewport: SIZE,
    screen: SIZE,
    colorScheme: "dark",
    reducedMotion: "no-preference",
    storageState: existsSync(PREVIEW_STATE_FILE) ? PREVIEW_STATE_FILE : undefined,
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
    const css = "vercel-live-feedback, #vercel-live-feedback, [data-vercel-toolbar], vercel-toolbar { display: none !important; }";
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
  const { ctx, page } = await newShot(browser);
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
  const { ctx, page } = await newShot(browser);
  const t = Date.now();
  // The same three as shot 3 (the nav's "Compare example" link opens these ids), straight to Compare.
  await page.goto("/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support", { waitUntil: "load" });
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

test("shot 5: Send a flyer, signed out", async ({ browser }) => {
  const { ctx, page } = await newShot(browser);
  const t = Date.now();
  await page.goto("/flyer-drop", { waitUntil: "load" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await hold(page, 3000);
  await midShot(page, "shot5-flyer");
  // Signed out, the page shows only the sign-in line: no sample tray to tap. Nothing is clicked.
  await slowScroll(page, 300, 200);
  await hold(page, 3000);
  await finish("shot5-flyer", ctx, page, t);
});
