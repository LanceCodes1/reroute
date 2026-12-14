import { expect, test, type Page } from "@playwright/test";

// U39: Ask Ari has its own page, /ari. No model call (signed out gets the quick summary), no database writes.
// Visible-only matches: the shell can briefly hold a hidden copy of the page while it hydrates.
const IDS = ["prog-cashout-crew", "prog-night-aide", "prog-peer-support"];
const NAMES = ["CashOut Crew", "Overnight Resident Aide", "Peer Support Specialist Scholarship"];
const ARI = `/ari?ids=${IDS.join(",")}`;
const COMPARE = `/compare?ids=${IDS.join(",")}`;
const SCREENS = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];

const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });
const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
async function hydrated(page: Page) {
  await page.locator("h1").filter({ visible: true }).first().waitFor();
  await page.waitForTimeout(600); // let client controls attach
}

test("/ari?ids= shows the picked programs, a link back to that comparison, the label, and the Ask Ari panel", async ({ page }) => {
  await page.goto(ARI);
  const m = main(page);
  await expect(page.getByRole("heading", { level: 1, name: "Ask Ari" }).filter({ visible: true })).toBeVisible();
  // Changed Dec 8, 2026 (U43, Lance approved label-location changes): the label moved from the page into the app header.
  await expect(page.getByRole("banner").getByText("Sample data, not real opportunities.", { exact: true })).toBeVisible();
  for (const name of NAMES) await expect(m.getByRole("listitem").filter({ hasText: name })).toHaveCount(1);
  await expect(m.getByRole("link", { name: "Back to this comparison" })).toHaveAttribute("href", COMPARE);
  await expect(m.getByText(/example/i)).toHaveCount(0); // real picks are not labeled as an example
  // The panel, with its words fitted to a page of its own.
  await expect(m.getByText("Ari is an AI explainer, not a case manager.")).toBeVisible();
  await expect(m).not.toContainText("numbers above");
  // U48 follow-up (Lance approved): the access line was removed (the two cards replace it), so its check is gone.
  // U48 (Lance approved): signed out, the questions are open in the quick-summary card, with its own button.
  await expect(m.getByRole("group", { name: "Do you need money coming in this month?" })).toBeVisible();
  await expect(m.getByRole("button", { name: "Get my quick summary" })).toBeVisible();
});

// U48 follow-up (Lance approved): the access line and its "above the form" check were removed; the cards replace it.
test("/ari signed out: there is one main (amber) button", async ({ page }) => {
  await page.goto(ARI);
  await hydrated(page);
  const m = main(page);
  await expect(m.getByRole("link", { name: "Sign in to ask Ari" })).toBeVisible(); // U48 (Lance approved): new wording
  await expect(m.locator("a.bg-action, button.bg-action")).toHaveCount(1);
});

test("signing in from /ari returns to the same /ari address with its ids", async ({ page }) => {
  await page.goto(ARI);
  const signIn = main(page).getByRole("link", { name: "Sign in to ask Ari" }); // U48 (Lance approved): new wording
  const href = (await signIn.getAttribute("href"))!;
  expect(href.startsWith("/sign-in?redirect_url=")).toBe(true);
  expect(new URL(href, "http://x").searchParams.get("redirect_url")).toBe(`/ari?ids=${IDS.join("%2C")}`);
});

test("/ari with no ids and nothing picked: the demo trio, labeled as an example, with Choose programs", async ({ page }) => {
  await page.goto("/ari");
  const m = main(page);
  // Changed Dec 14, 2026 (radar sweep Dec 14, Lance approved): the example line is now "Showing an example. Pick your own…".
  await expect(m.getByText("Showing an example. Pick your own with Choose programs.", { exact: true })).toBeVisible();
  for (const name of NAMES) await expect(m.getByRole("listitem").filter({ hasText: name })).toHaveCount(1);
  await expect(m.getByRole("link", { name: "Choose programs" })).toHaveAttribute("href", "/programs");
  // U48 (Lance approved): signed out, the quick-summary button is "Get my quick summary".
  await expect(m.getByRole("button", { name: "Get my quick summary" })).toBeVisible();
  // Asking works on the example too (quick summary, no model call).
  await m.getByRole("button", { name: "Get my quick summary" }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Quick summary", exact: true })).toBeVisible({ timeout: 20_000 });
});

test("/ari with no ids uses the programs picked in this tab", async ({ page }) => {
  await page.goto("/programs");
  await hydrated(page);
  for (const name of ["Gold Coast Solar Fellowship", "Big Rig Academy"]) {
    await page.getByRole("checkbox", { name: `Compare ${name}` }).filter({ visible: true }).check();
  }
  await page.goto("/ari");
  await expect(page).toHaveURL(/\/ari\?ids=prog-gold-coast-solar,prog-big-rig-academy$/);
  const m = main(page);
  await expect(m.getByRole("listitem").filter({ hasText: "Gold Coast Solar Fellowship" })).toHaveCount(1);
  await expect(m.getByRole("listitem").filter({ hasText: "Big Rig Academy" })).toHaveCount(1);
  await expect(m.getByText("Showing an example. Pick your own with Choose programs.", { exact: true })).toHaveCount(0); // radar sweep Dec 14, Lance approved: new line
});

for (const s of SCREENS) {
  test(`Ask Ari in the nav goes to /ari and is highlighted there (${s.width})`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto("/programs");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toHaveCount(1);
    const ask = nav.getByRole("link", { name: "Ask Ari" });
    await expect(ask).toHaveAttribute("href", "/ari");
    await ask.click();
    await expect(page).toHaveURL(/\/ari(\?ids=[^&]+)?$/);
    await expect(nav.getByRole("link", { name: "Ask Ari" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Compare" })).not.toHaveAttribute("aria-current", "page");
  });

  test(`Compare: one "Ask Ari about these" button on the first screen with the same ids; no Ari panel there (${s.width})`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto(COMPARE);
    await hydrated(page);
    const m = main(page);
    const button = m.getByRole("link", { name: "Ask Ari about these" });
    await expect(button).toHaveCount(1);
    await expect(button).toHaveAttribute("href", ARI);
    await expect(button).toBeInViewport({ ratio: 1 });
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(m.getByRole("link", { name: /Jump to Ari/ })).toHaveCount(0);
    await expect(m.getByRole("button", { name: "Ask Ari" })).toHaveCount(0);
    await expect(m.getByText("Ari is an AI explainer, not a case manager.")).toHaveCount(0);
    await button.click();
    await expect(page).toHaveURL(new RegExp(`${ARI.replace(/[?]/g, "\\?")}$`));
    for (const name of NAMES) await expect(main(page).getByRole("listitem").filter({ hasText: name })).toHaveCount(1);
  });

  test(`/ari at ${s.width}: no sideways scroll, and the main controls are 44 px+ tall`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto(ARI);
    await hydrated(page);
    const m = main(page);
    for (const control of [
      m.getByRole("button", { name: "Get my quick summary" }), // U48 (Lance approved): signed-out wording
      m.getByRole("link", { name: "Sign in to ask Ari" }),
      m.getByRole("link", { name: "Back to this comparison" }),
    ]) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect(await noSideways(page)).toBe(true);
  });
}

test("keyboard: Tab reaches Ask Ari about these on Compare with a visible ring, and Enter opens /ari", async ({ page }) => {
  await page.goto(COMPARE);
  await hydrated(page);
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      if (!a || a.textContent?.trim() !== "Ask Ari about these") return null;
      const c = getComputedStyle(a);
      return { style: c.outlineStyle, width: parseFloat(c.outlineWidth) };
    });
    if (r) {
      expect(r.style).toBe("solid");
      expect(r.width).toBeGreaterThanOrEqual(3);
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/ari\?ids=/);
      return;
    }
  }
  throw new Error("Tab never reached Ask Ari about these");
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("/ari: nothing moves (no animation changes position or size)", async ({ page }) => {
    await page.goto(ARI);
    await hydrated(page);
    const moving = await page.evaluate(() =>
      document.getAnimations().flatMap((a) => {
        const kf = (a.effect as KeyframeEffect | null)?.getKeyframes?.() ?? [];
        const props = [...new Set(kf.flatMap((f) => Object.keys(f)))];
        return props.filter((p) => !/color$/i.test(p) && /transform|translate|scale|rotate|width|height|inset|top|left/i.test(p));
      }),
    );
    expect(moving).toEqual([]);
  });
});
