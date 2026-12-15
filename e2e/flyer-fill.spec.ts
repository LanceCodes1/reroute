import { readFileSync } from "node:fs";
import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";
import { contrastFailures } from "./helpers/contrast";
import { FLYER_DRAFT_BANNER, mapFlyerAnswer } from "../src/lib/flyer/flyerFields";
import { FILLED_LINE } from "../src/lib/flyer/fillCue";

// Send a flyer (Lance, Dec 15): after Ari's draft fills the form, the page glides so the AI draft banner sits near the top,
// with the line and Program name under it (a jump under Reduce Motion; changed Dec 15, "Lance, Dec 15: land on the AI draft
// banner", from Program name at the top), focus stays put, one polite line says Ari filled them, and filled fields stand out. Never a real
// Claude call and never a write: the photo route is a stand-in and any Send POST is aborted.
const SAMPLE = readFileSync("e2e/fixtures/sample-flyer.png");
const email = process.env.E2E_CLERK_USER_EMAIL;
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const ROUTE = "/api/flyer-drop/participant";
const STAND_IN = mapFlyerAnswer(
  JSON.stringify({
    kind: "program_flyer",
    name: "Pier Nine Kitchen Crew",
    orgName: "Pier Nine Community Kitchen",
    area: "Wilmington",
    shortDescription: "Learn commercial kitchen skills alongside a working crew.",
    infoUrl: null,
    duration: null,
    payType: "hourly",
    payAmount: "18.50",
    payMaxAmount: null,
    payPeriod: null,
    payMilestones: null,
    payItems: null,
    payExtras: null,
    conditionsNote: null,
  }),
);
if (!STAND_IN.ok) throw new Error("stand-in draft must map");
const DRAFT_BODY = { ok: true, values: STAND_IN.values, errors: STAND_IN.errors, banner: FLYER_DRAFT_BANNER };
const SIZES = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;
const THEMES = ["light", "dark"] as const;
const TOKENS = { light: { foreground: "rgb(16, 24, 32)", input: "rgb(95, 107, 118)" }, dark: { foreground: "rgb(246, 245, 240)", input: "rgb(141, 154, 164)" } };

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const field = (page: Page, label: string) => main(page).getByLabel(label, { exact: true });

async function open(page: Page, theme: (typeof THEMES)[number], motion: "reduce" | "no-preference") {
  if (!email) {
    expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
    test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in flyer checks skipped");
  }
  test.setTimeout(Math.max(test.info().timeout, 120_000));
  await page.emulateMedia({ reducedMotion: motion });
  await page.addInitScript((t) => localStorage.setItem("reroute.theme", t), theme);
  await page.route(`**${ROUTE}`, (route: Route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(DRAFT_BODY) }));
  await page.route("**/flyer-drop**", (route) => (route.request().method() === "POST" && !route.request().url().includes("/api/") ? route.abort() : route.fallback()));
  await gotoWithClerkRetry(page, "/flyer-drop");
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
  await expect(main(page).getByRole("button", { name: "Take or choose a photo" })).toBeVisible();
}

// Records every scroll position from the pick on, so a glide (many steps) and a jump (one) can be told apart.
async function pick(page: Page) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    const w = window as unknown as { __ys: number[] };
    w.__ys = [];
    window.addEventListener("scroll", () => w.__ys.push(Math.round(window.scrollY)), { passive: true });
  });
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), main(page).getByRole("button", { name: "Take or choose a photo" }).click()]);
  await chooser.setFiles({ name: "flyer.png", mimeType: "image/png", buffer: SAMPLE });
  await expect(main(page).locator("[data-form-notice]")).toHaveText(FLYER_DRAFT_BANNER);
}
const ys = (page: Page) => page.evaluate(() => (window as unknown as { __ys: number[] }).__ys);

for (const size of SIZES) {
  for (const theme of THEMES) {
    test(`${size.name} ${theme}: the banner near the top, the line and Program name under it, focus stays put, filled vs empty, AA`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await open(page, theme, "reduce");
      await pick(page);

      const line = main(page).locator("[data-flyer-filled-line]");
      await expect(line).toHaveText(FILLED_LINE);
      await expect(line).toHaveAttribute("role", "status");
      await expect(line).toHaveAttribute("aria-live", "polite");
      // The banner lands near the top of the screen; the line and then Program name sit under it, in view.
      const banner = main(page).locator("[data-form-notice]");
      const label = main(page).locator('label[for="name"]');
      await expect.poll(async () => (await banner.boundingBox())!.y).toBeGreaterThanOrEqual(0);
      await expect.poll(async () => (await banner.boundingBox())!.y).toBeLessThan(120);
      const b = (await banner.boundingBox())!;
      const l = (await line.boundingBox())!;
      expect(l.y).toBeGreaterThanOrEqual(b.y + b.height);
      expect((await label.boundingBox())!.y).toBeGreaterThanOrEqual(l.y + l.height);
      await expect(line).toBeInViewport();
      await expect(field(page, "Program name")).toBeInViewport();

      // Focus never moves into a field on its own.
      expect(await page.evaluate(() => !!document.activeElement?.closest("form") && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement!.tagName))).toBe(false);

      // Filled: darker border, soft shadow, faint tint, medium weight. Empty: today's border.
      const name = field(page, "Program name");
      const duration = field(page, "How long it lasts");
      await expect(name).toHaveAttribute("data-ari-filled", "");
      await expect(duration).not.toHaveAttribute("data-ari-filled");
      const look = (l: typeof name) =>
        l.evaluate((el) => {
          const s = getComputedStyle(el);
          return { border: s.borderTopColor, shadow: s.boxShadow, weight: s.fontWeight, bg: s.backgroundColor };
        });
      const filled = await look(name);
      const empty = await look(duration);
      expect(filled.border).toBe(TOKENS[theme].foreground);
      expect(filled.shadow).not.toBe("none");
      expect(filled.weight).toBe("500");
      expect(filled.bg).not.toBe(empty.bg);
      expect(empty.border).toBe(TOKENS[theme].input);
      expect(empty.weight).toBe("400");
      await expect(field(page, "How does it pay?")).toHaveAttribute("data-ari-filled", "");

      // Editing updates the look: clear a filled one, type into an empty one.
      await name.fill("");
      await expect(name).not.toHaveAttribute("data-ari-filled");
      // A style change lands on the next frame, so wait for it rather than reading it once.
      await expect.poll(async () => (await look(name)).border).toBe(TOKENS[theme].input);
      await duration.fill("12 weeks");
      await expect(duration).toHaveAttribute("data-ari-filled", "");
      await expect.poll(async () => (await look(duration)).border).toBe(TOKENS[theme].foreground);
      await name.fill("Pier Nine Kitchen Crew");

      const aa = await contrastFailures(page, "main form");
      expect(aa.fails).toEqual([]);
      expect(aa.perRoot[0]).toBeGreaterThan(10);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }
}

test.describe("1280 light: the scroll itself", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("motion allowed: the page glides (many small steps) to the AI draft banner", async ({ page }) => {
    await open(page, "light", "no-preference");
    await pick(page);
    const banner = main(page).locator("[data-form-notice]");
    await expect.poll(async () => (await banner.boundingBox())!.y, { timeout: 5_000 }).toBeLessThan(120);
    await page.waitForTimeout(800);
    const steps = await ys(page);
    expect(steps.length).toBeGreaterThanOrEqual(3);
    expect(new Set(steps).size).toBeGreaterThanOrEqual(3);
  });

  test("Reduce Motion: one jump, no glide", async ({ page }) => {
    await open(page, "light", "reduce");
    await pick(page);
    const banner = main(page).locator("[data-form-notice]");
    await expect.poll(async () => (await banner.boundingBox())!.y, { timeout: 5_000 }).toBeLessThan(120);
    await page.waitForTimeout(800);
    const steps = (await ys(page)).filter((y) => y > 0);
    expect(new Set(steps).size).toBeLessThanOrEqual(1);
  });
});
