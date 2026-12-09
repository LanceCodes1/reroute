import { expect, test, type Page } from "@playwright/test";

// U36: no neglected pages. Program page "Add to compare" (shares the Programs page's picks and bar) and Build my stack's
// "Try an example". No Ari, no database writes (the report form is never sent). Visible-only matches: the shell can
// briefly hold a hidden copy of the page while it hydrates.
const SCREENS = [
  { name: "390", width: 390, height: 844 },
  { name: "1024×640", width: 1024, height: 640 },
  { name: "1280×800", width: 1280, height: 800 },
];
const DETAIL = "/programs/prog-gold-coast-solar";
const v = (page: Page, role: Parameters<Page["getByRole"]>[0], name: string | RegExp) =>
  page.getByRole(role, { name }).filter({ visible: true });
const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

async function hydrated(page: Page) {
  await page.locator("h1").filter({ visible: true }).first().waitFor();
  await page.waitForTimeout(600); // let client controls attach
}

for (const s of SCREENS) {
  test(`program page at ${s.name}: Add to compare and Share what happened are 44 px+ tall; no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width: s.width, height: s.height });
    await page.goto(DETAIL);
    await hydrated(page);
    for (const name of ["Add to compare", "Share what happened"]) {
      const box = (await v(page, "button", name).boundingBox())!;
      expect(box.height, `${name} height`).toBeGreaterThanOrEqual(44);
    }
    expect(await noSideways(page)).toBe(true);
  });

  test(`build my stack at ${s.name}: Try an example and Clear are 44 px+ tall; no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width: s.width, height: s.height });
    await page.goto("/stack");
    await hydrated(page);
    for (const name of ["Try an example", "Clear"]) {
      const box = (await v(page, "button", name).boundingBox())!;
      expect(box.height, `${name} height`).toBeGreaterThanOrEqual(44);
    }
    await v(page, "button", "Try an example").click();
    // Changed Dec 8, 2026 (U46, Lance approved: "takes over" wording in overlap months): the new example overlaps in Month 2,
    // so its sentence says "starts in Month 2, while … is still running". Same promise: the result's hand-off sentence shows.
    await expect(page.getByText(/takes over from Month|starts in Month \d+, while/).filter({ visible: true })).toBeVisible();
    expect(await noSideways(page)).toBe(true);
  });
}

test("Add to compare shares the Programs page's picks and bar, both ways", async ({ page }) => {
  await page.goto(DETAIL);
  await hydrated(page);
  await v(page, "button", "Add to compare").click();
  await expect(v(page, "button", "Remove from compare")).toBeVisible();
  await expect(page.getByText("1 picked — pick 1 or 2 more").filter({ visible: true })).toBeVisible();

  // The Programs page shows the same pick, checked, with the same bar.
  await v(page, "link", "← All programs").click();
  await expect(page).toHaveURL(/\/programs$/);
  await expect(page.getByRole("checkbox", { name: "Compare Gold Coast Solar Fellowship" }).filter({ visible: true })).toBeChecked();
  await expect(page.getByText("1 picked — pick 1 or 2 more").filter({ visible: true })).toBeVisible();
  await page.getByRole("checkbox", { name: "Compare CashOut Crew" }).filter({ visible: true }).check();
  await v(page, "link", "Compare →").click();
  await expect(page).toHaveURL(/\/compare\?ids=prog-gold-coast-solar,prog-cashout-crew$/);
});

test("removing on the program page removes it from the bar; Clear in the bar empties the picks", async ({ page }) => {
  await page.goto(DETAIL);
  await hydrated(page);
  await v(page, "button", "Add to compare").click();
  await v(page, "button", "Remove from compare").click();
  await expect(v(page, "button", "Add to compare")).toBeVisible();
  await expect(page.getByText(/picked/).filter({ visible: true })).toHaveCount(0);
  await v(page, "button", "Add to compare").click();
  await v(page, "button", "Clear").click();
  await expect(v(page, "button", "Add to compare")).toBeVisible();
});

test("a saved pick for a program that no longer exists doesn't count", async ({ page }) => {
  await page.goto("/programs");
  await page.evaluate(() => sessionStorage.setItem("reroute.comparePicks.v1", JSON.stringify(["gone-1", "gone-2", "gone-3"])));
  await page.goto(DETAIL);
  await hydrated(page);
  await expect(v(page, "button", "Add to compare")).toBeEnabled();
  await expect(page.getByText(/picked/).filter({ visible: true })).toHaveCount(0);
});

test("with 3 already picked, Add to compare is off and says why", async ({ page }) => {
  await page.goto("/programs");
  await hydrated(page);
  for (const name of ["CashOut Crew", "Big Rig Academy", "Harbor Logistics Academy"]) {
    await page.getByRole("checkbox", { name: `Compare ${name}` }).filter({ visible: true }).check();
  }
  await page.goto(DETAIL);
  await hydrated(page);
  await expect(v(page, "button", "Add to compare")).toBeDisabled();
  await expect(page.getByText("You've picked 3. Remove one to add this program.").filter({ visible: true })).toBeVisible();
});

test("keyboard: Tab reaches Add to compare with a visible focus ring, and Enter adds it", async ({ page }) => {
  await page.goto(DETAIL);
  await hydrated(page);
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      if (!a || a.textContent?.trim() !== "Add to compare") return null;
      const c = getComputedStyle(a);
      return { style: c.outlineStyle, width: parseFloat(c.outlineWidth) };
    });
    if (r) {
      expect(r.style).toBe("solid");
      expect(r.width).toBeGreaterThanOrEqual(3);
      await page.keyboard.press("Enter");
      await expect(v(page, "button", "Remove from compare")).toBeFocused();
      return;
    }
  }
  throw new Error("Tab never reached Add to compare");
});

// Changed Dec 8, 2026 (U46, Lance approved: tests naming the old example pair, and "takes over" in overlap months): the example
// is now CashOut Crew from Month 1 and Peer Support Specialist Scholarship from Month 2, which overlap in Month 2. Same
// checks: two real programs and start months, never "best", changeable, clearable.
test("Try an example fills two real programs and start months, never called best; it can be changed and cleared", async ({ page }) => {
  await page.goto("/stack");
  await hydrated(page);
  const first = page.getByRole("group", { name: "First program" }).filter({ visible: true });
  const second = page.getByRole("group", { name: "Second program", exact: true }).filter({ visible: true }); // U49: the label was "Second program (takes over)" (Lance approved)
  await v(page, "button", "Try an example").click();
  await expect(first.getByLabel("Program")).toHaveValue("prog-cashout-crew");
  await expect(first.getByLabel(/Start month/)).toHaveValue("1");
  await expect(second.getByLabel("Program")).toHaveValue("prog-peer-support");
  await expect(second.getByLabel(/Start month/)).toHaveValue("2");
  await expect(page.getByText("Peer Support Specialist Scholarship starts in Month 2, while CashOut Crew is still running.").filter({ visible: true })).toBeVisible();
  await expect(page.locator("main").filter({ visible: true })).not.toContainText(/\bbest\b/i);
  await expect(v(page, "button", "Try an example")).toHaveCount(0); // only offered while the stack is empty
  // Keyboard focus isn't lost when the button goes away: it lands on the first program.
  await expect(first.getByLabel("Program")).toBeFocused();

  // Still theirs to change.
  await second.getByLabel(/Start month/).selectOption({ label: "Month 5" });
  await expect(page.getByText("Peer Support Specialist Scholarship takes over from Month 5.").filter({ visible: true })).toBeVisible(); // no overlap now

  await v(page, "button", "Clear").click();
  await expect(page.getByText("Pick two programs to see your money line.").filter({ visible: true })).toBeVisible();
  await expect(v(page, "button", "Try an example")).toBeVisible();
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("both controls work with no sliding page motion", async ({ page }) => {
    await page.goto(DETAIL);
    await hydrated(page);
    const main = page.locator("main").filter({ visible: true });
    expect(await main.evaluate((m) => getComputedStyle(m).animationName)).not.toBe("page-enter");
    await v(page, "button", "Add to compare").click();
    await expect(v(page, "button", "Remove from compare")).toBeVisible();
    await page.goto("/stack");
    await hydrated(page);
    await v(page, "button", "Try an example").click();
    // Changed Dec 8, 2026 (U46, Lance approved: "takes over" wording in overlap months): the new example overlaps in Month 2,
    // so its sentence says "starts in Month 2, while … is still running". Same promise: the result's hand-off sentence shows.
    await expect(page.getByText(/takes over from Month|starts in Month \d+, while/).filter({ visible: true })).toBeVisible();
  });
});
