import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";
import { contrastFailures } from "./helpers/contrast";
import { FLYER_DRAFT_BANNER, mapFlyerAnswer } from "../src/lib/flyer/flyerFields";
import { SAMPLE_FLYERS, SAMPLE_FLYER_LABEL, SAMPLE_TRAY_HEADING } from "../src/lib/flyer/sampleFlyers";

// "Try a sample flyer" tray (Lance approved Dec 10). Never a real Claude call and never a write: the photo routes are
// swapped for a stand-in and any form POST (Send / Add program) is aborted.
const userEmail = process.env.E2E_CLERK_USER_EMAIL;
const navigatorEmail = process.env.E2E_CLERK_NAVIGATOR_EMAIL;

const STAND_IN = mapFlyerAnswer(
  JSON.stringify({
    kind: "program_flyer",
    name: "Northgate Urban Farm Crew",
    orgName: "Northgate Growers Co-op",
    area: "Compton",
    shortDescription: null,
    infoUrl: "northgate.example.org",
    duration: "10 weeks",
    payType: "per_period",
    payAmount: "400",
    payMaxAmount: null,
    payPeriod: "week",
    payMilestones: null,
    payItems: null,
    payExtras: null,
    conditionsNote: "Stipend paid for weeks you attend",
  }),
);
if (!STAND_IN.ok) throw new Error("stand-in draft must map");
const DRAFT_BODY = { ok: true, values: STAND_IN.values, errors: STAND_IN.errors, banner: FLYER_DRAFT_BANNER };

const PAGES = [
  { who: "participant", email: userEmail, path: "/flyer-drop", route: "**/api/flyer-drop/participant", post: "/flyer-drop" },
  { who: "navigator", email: navigatorEmail, path: "/navigator/programs/new?from=flyer", route: "**/api/flyer-drop", post: "/navigator/programs/new" },
] as const;

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const tile = (page: Page, title: string) => main(page).getByRole("button", { name: `Try ${title} (${SAMPLE_FLYER_LABEL})` });

async function signIn(page: Page, email: string | undefined, who: string, path: string) {
  test.skip(!email, `${who} test email not set; signed-in tray checks skipped`);
  test.setTimeout(Math.max(test.info().timeout, 120_000));
  await gotoWithClerkRetry(page, path);
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
}

async function standIn(page: Page, route: string, post: string) {
  const uploads: Buffer[] = [];
  await page.route(route, async (r: Route) => {
    if (r.request().method() !== "POST") return r.fallback();
    uploads.push(r.request().postDataBuffer() ?? Buffer.alloc(0));
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(DRAFT_BODY) });
  });
  await page.route(`**${post}**`, async (r) => {
    if (r.request().method() === "POST" && !r.request().url().includes("/api/")) return r.abort();
    return r.fallback();
  });
  return uploads;
}

// The JPEG's size from its frame header (SOF0/SOF2).
function jpegSize(body: Buffer): [number, number] {
  const start = body.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
  expect(start, "a JPEG was uploaded").toBeGreaterThan(0);
  for (let i = start + 2; i < body.length - 9; i++) {
    if (body[i] === 0xff && (body[i + 1] === 0xc0 || body[i + 1] === 0xc2)) return [body.readUInt16BE(i + 7), body.readUInt16BE(i + 5)];
  }
  return [0, 0];
}

test("every sample flyer and thumbnail is served as an image", async ({ request }) => {
  for (const f of SAMPLE_FLYERS) {
    for (const p of [f.file, f.thumb]) {
      const res = await request.get(p);
      expect(res.status(), p).toBe(200);
      expect(res.headers()["content-type"], p).toMatch(/^image\/(png|jpeg|webp)/);
    }
  }
});

test("signed out: no tray (there's no photo panel)", async ({ page }) => {
  await page.goto("/flyer-drop");
  await expect(page.getByText(SAMPLE_TRAY_HEADING)).toHaveCount(0);
});

for (const p of PAGES) {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    test.describe(`${p.who} at ${viewport.width} px`, () => {
      test.use({ viewport });

      test("click a tile → one shrunk JPEG upload → the draft fills the form", async ({ page }) => {
        await signIn(page, p.email, p.who, p.path);
        const uploads = await standIn(page, p.route, p.post);
        await gotoWithClerkRetry(page, p.path);
        await expect(main(page).getByText(SAMPLE_TRAY_HEADING)).toBeVisible();
        await expect(main(page).locator("[data-sample-flyer]")).toHaveCount(6);
        await expect(main(page).getByText(SAMPLE_FLYER_LABEL, { exact: true })).toHaveCount(6);
        const t = tile(page, SAMPLE_FLYERS[1].title); // the corkboard photo (a JPG)
        expect((await t.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await t.click();
        await expect(main(page).locator("[data-form-notice]")).toHaveText(FLYER_DRAFT_BANNER);
        await expect(main(page).getByLabel("Program name", { exact: true })).toHaveValue("Northgate Urban Farm Crew");
        expect(uploads).toHaveLength(1);
        const [w, h] = jpegSize(uploads[0]);
        expect(Math.max(w, h)).toBeLessThanOrEqual(1600);
        expect(uploads[0].length).toBeLessThan(4 * 1024 * 1024);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      });
    });
  }

  test(`${p.who}: keyboard (focus a tile, Enter) and drag a tile onto the photo panel each read one flyer`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, p.email, p.who, p.path);
    const uploads = await standIn(page, p.route, p.post);
    await gotoWithClerkRetry(page, p.path);
    await tile(page, SAMPLE_FLYERS[0].title).focus();
    await page.keyboard.press("Enter");
    await expect(main(page).locator("[data-form-notice]")).toBeVisible();
    await expect.poll(() => uploads.length).toBe(1);

    await tile(page, SAMPLE_FLYERS[2].title).dragTo(main(page).locator("[data-flyer-drop-zone]").getByRole("heading"));
    await expect.poll(() => uploads.length).toBe(2);
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    test(`${theme} at ${viewport.width}: the tray meets AA`, async ({ page }) => {
      await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
      await page.setViewportSize(viewport);
      await signIn(page, userEmail, "participant", "/flyer-drop");
      await gotoWithClerkRetry(page, "/flyer-drop");
      await expect(main(page).locator("[data-sample-flyer]")).toHaveCount(6);
      expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(theme === "dark");
      const r = await contrastFailures(page, "main [data-flyer-drop-zone]");
      expect(r.fails).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }
}
