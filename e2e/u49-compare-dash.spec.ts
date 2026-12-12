import { expect, test, type Page } from "@playwright/test";

// U49: the Compare dashboard. Three boxes above the chart (Pay now, Where it led, Projected Year 1), the chart, then the
// detail cards and effort rows folded under "See all the details". No Ari call, no database writes. Visible-only matches.
// R2 Compare (Lance approved, Dec 8; name changed Dec 9): the fold is renamed "Program details: pay, length, who verified" and holds
// one tile per program (the same labels as <dt>, not one <h3> section per row).
const FOLD = "Program details: pay, length, who verified";
const TRIO = "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support";
const HIDDEN_PAIR = "/compare?ids=prog-next-level-tech,prog-gold-coast-solar";
const NAMES = ["CashOut Crew", "Overnight Resident Aide", "Peer Support Specialist Scholarship"];

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const boxes = (page: Page) => main(page).locator("[role=group][aria-labelledby^=dash-]");
const box = (page: Page, title: string) => main(page).getByRole("group", { name: title, exact: true });

for (const s of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`at ${s.width}: three boxes, every program in the same order with its chart marker, then the chart, then the fold`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto(TRIO);
    await expect(boxes(page)).toHaveCount(3);
    await expect(boxes(page).locator("h3")).toHaveText(["Pay now", "Where it led", "Projected Year 1"]);
    for (const b of await boxes(page).all()) {
      const items = b.locator("li");
      await expect(items).toHaveCount(3);
      for (const [i, name] of NAMES.entries()) await expect(items.nth(i)).toContainText(name);
      // Each line has the chart's marker (shape plus color), never color alone: the name is beside it.
      const fills = await items.evaluateAll((els) => els.map((li) => li.querySelector("svg :is(circle, rect, polygon)")?.getAttribute("fill")));
      expect(fills).toEqual(["var(--path-1)", "var(--path-2)", "var(--path-3)"]);
    }
    // One big figure each, from the existing code.
    await expect(box(page, "Where it led").locator("li").first()).toContainText("2 of 11");
    await expect(box(page, "Where it led")).toContainText("Got a job within 90 days of leaving");
    await expect(box(page, "Projected Year 1")).toContainText("Months 1 to 12, projected from sample data");
    await expect(box(page, "Projected Year 1").locator("li").nth(1)).toContainText("Overnight Resident Aide (if hired)");
    await expect(box(page, "Projected Year 1").locator("li").first()).toContainText(/\$\d/);

    // No ranking, winner or percent in the boxes; neutral colors (no teal/red/green classes on the figures).
    // Changed Dec 11 (Lance, b-chart-read; logged): Where it led's figures show their percent, "2 of 11 (18%)". That
    // whole-number percent is the only one allowed, and only there.
    const text = (await boxes(page).allTextContents()).join(" ");
    expect(text.replace(/ \((\d{1,3}|under 1|over 99)%\)/g, "")).not.toMatch(/%|best|winner|most|#1/i);
    for (const t of ["Pay now", "Projected Year 1"]) expect(await box(page, t).innerText()).not.toMatch(/%/);
    expect(await boxes(page).locator(".num").evaluateAll((els) => els.map((e) => e.className).join(" "))).not.toMatch(/teal|green|red|destructive/);

    // Order: boxes, chart, then the fold (closed), then Ask another AI still visible.
    const top = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())!.y;
    const chart = main(page).locator("svg[role=group]");
    const fold = main(page).getByText(FOLD, { exact: true });
    expect(await top(boxes(page).first())).toBeLessThan(await top(chart));
    expect(await top(chart)).toBeLessThan(await top(fold));
    await expect(main(page).locator("details").filter({ hasText: FOLD })).not.toHaveAttribute("open", /.*/);
    await expect(main(page).getByRole("region", { name: "Ask another AI" })).toBeVisible();
    await expect(main(page).getByRole("link", { name: "Ask Ari about these" })).toBeVisible();
    await expect(main(page).getByRole("link", { name: "Stack these" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("too few reports: Where it led says 'Not enough reports yet.', never a count", async ({ page }) => {
  await page.goto(HIDDEN_PAIR);
  const first = box(page, "Where it led").locator("li").first();
  await expect(first).toContainText("Next Level Tech");
  await expect(first).toContainText("Not enough reports yet.");
  await expect(first).not.toContainText(/\d+ of \d+/);
});

test("the details fold: closed at first; opening it shows the detail cards and the effort rows", async ({ page }) => {
  await page.goto(TRIO);
  const m = main(page);
  const labels = m.locator("details[data-program-details] dt");
  for (const h of ["Verified by", "Duration", "Area", "Effort"]) {
    await expect(labels.getByText(h, { exact: true }).first()).toBeHidden();
  }
  await m.getByText(FOLD, { exact: true }).click();
  for (const h of ["Pay", "Where it led", "Verified by", "Duration", "Area", "Effort"]) {
    await expect(labels.getByText(h, { exact: true })).toHaveCount(3); // one per program
    for (const l of await labels.getByText(h, { exact: true }).all()) await expect(l).toBeVisible();
  }
  await expect(m.locator("details").getByText("Most recent exit: Jul 2026").first()).toBeVisible();
  await expect(m.locator("details").getByText(/hrs\/week/).first()).toBeVisible();
});

// Real keyboard focus (Tab), so :focus-visible applies.
async function tabToBox(page: Page) {
  await page.waitForTimeout(600); // let the page hydrate
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement?.getAttribute("aria-labelledby") === "dash-0")) return;
  }
  throw new Error("Tab never reached the Pay now box");
}

test("boxes lift with a soft glow on keyboard focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(TRIO);
  const first = boxes(page).first();
  await tabToBox(page);
  await page.waitForTimeout(300);
  // Tailwind's translate utilities set the CSS translate property (not transform).
  const s = await first.evaluate((e) => ({ t: getComputedStyle(e).translate, shadow: getComputedStyle(e).boxShadow }));
  expect(s.t).toMatch(/-2px/);
  expect(s.shadow).not.toBe("none");
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("boxes don't move on focus", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(TRIO);
    const first = boxes(page).first();
    await tabToBox(page);
    await page.waitForTimeout(300);
    expect(await first.evaluate((e) => [getComputedStyle(e).translate, getComputedStyle(e).transform])).toEqual(["none", "none"]);
  });
});

// Release 2 (Lance): where the counts come from, right under the chart and visible without opening anything.
for (const s of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`at ${s.width}: "Where these counts come from" sits right under the chart, open, with no counts repeated`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto(TRIO);
    const src = main(page).getByRole("region", { name: "Where these counts come from" });
    await expect(src).toBeVisible();
    await expect(src).toContainText("Navigator-approved reports from people who left at least 90 days ago.");
    await expect(src).toContainText("Unknown answers aren't counted as no.");
    await expect(src.locator("li")).toHaveCount(3);
    await expect(src.locator("li").first()).toContainText("CashOut Crew");
    await expect(src.locator("li").first()).toContainText("self-reported; most recent exit Jul 2026");
    await expect(src).not.toContainText(/\d+ of \d+/);
    // Right under the chart card, above the fold.
    const chartCard = main(page).locator("svg[role=group]");
    const fold = main(page).getByText(FOLD, { exact: true });
    const y = (await src.boundingBox())!.y;
    expect(y).toBeGreaterThan((await chartCard.boundingBox())!.y);
    expect(y).toBeLessThan((await fold.boundingBox())!.y);
    await expect(src.locator("xpath=ancestor::details")).toHaveCount(0);
  });
}
