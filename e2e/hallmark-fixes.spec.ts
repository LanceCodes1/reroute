import { expect, test, type Locator, type Page } from "@playwright/test";
import { contrastFailures } from "./helpers/contrast";

// Hallmark fixes (Lance, Dec 11; audit docs/design/hallmark-audit.md). Read only: no Ari call, no sign-in, no writes.
const TRIO = "prog-cashout-crew,prog-night-aide,prog-peer-support";
const APP_PAGES = [
  "/programs",
  "/programs/prog-cashout-crew",
  `/compare?ids=${TRIO}`,
  `/ari?ids=${TRIO}`,
  "/stack",
  "/routes",
  "/flyer-drop",
  "/about",
  "/whats-next",
  "/about/creator",
];
const SIZES = [
  { width: 390, height: 844, h1: 28 },
  { width: 1280, height: 800, h1: 36 },
];
const AMBER = "rgb(255, 191, 71)";
const main = (page: Page) => page.locator("main").filter({ visible: true }).filter({ has: page.locator("h1") });

async function open(page: Page, url: string, size: { width: number; height: number }, theme: "light" | "dark" = "light") {
  await page.addInitScript((t) => window.localStorage.setItem("reroute.theme", t), theme);
  await page.setViewportSize(size);
  await page.goto(url);
  await expect(main(page).locator("h1")).toBeVisible();
  await page.waitForTimeout(700); // hydrated, reveals done
}

// The tappable height: how far up and down from the center a tap still lands on this element (pseudo-element hit
// areas count; that is what a finger hits).
async function hitHeight(target: Locator) {
  await target.evaluate((el) => el.scrollIntoView({ block: "center" })); // clear of the sticky header and bottom nav
  return target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const x = r.left + Math.min(r.width / 2, 12);
    const cy = r.top + r.height / 2;
    const hits = (y: number) => {
      const at = document.elementFromPoint(x, y);
      return !!at && (at === el || el.contains(at));
    };
    let up = 0;
    while (up < 40 && hits(cy - up - 1)) up++;
    let down = 0;
    while (down < 40 && hits(cy + down + 1)) down++;
    return up + down + 1;
  });
}

for (const s of SIZES) {
  test(`2. every app page's h1 is ${s.h1} px at ${s.width}`, async ({ page }) => {
    for (const url of APP_PAGES) {
      await open(page, url, s);
      const h1 = main(page).locator("h1").first();
      const look = await h1.evaluate((e) => ({ size: parseFloat(getComputedStyle(e).fontSize), family: getComputedStyle(e).fontFamily }));
      expect(look.size, url).toBe(s.h1);
      expect(look.family.toLowerCase(), url).toContain("manrope");
    }
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const s of SIZES) {
    test(`1. ${theme} at ${s.width}: Ask Ari's picked chips are outlined with a check, never amber`, async ({ page }) => {
      await open(page, `/ari?ids=${TRIO}`, s, theme);
      const picked = main(page).locator("label:has(input:checked)");
      await expect(picked).toHaveCount(3);
      for (const chip of await picked.all()) {
        const look = await chip.evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor, ring: getComputedStyle(e).boxShadow }));
        expect(look.bg).not.toBe(AMBER);
        expect(look.ring, "a 2 px ring").toMatch(/0px 0px 0px 2px/);
        await expect(chip.locator("svg")).toBeVisible(); // the check
      }
      const unpicked = main(page).locator("label:has(input[type=radio]:not(:checked))").first();
      await expect(unpicked.locator("svg")).toBeHidden();
    });

    test(`1. ${theme} at ${s.width}: Routes' selected tab and selected summary card are outlined with a check, never amber`, async ({ page }) => {
      await open(page, "/routes", s, theme);
      const tab = main(page).getByRole("tab", { selected: true });
      const tabLook = await tab.evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor, ring: getComputedStyle(e).boxShadow }));
      expect(tabLook.bg).not.toBe(AMBER);
      expect(tabLook.ring).toMatch(/0px 0px 0px 2px/);
      await expect(tab.locator("svg")).toBeVisible();
      // Follow-up (Dec 11): unselected tabs keep the check's space, hidden, so no tab changes width when picked.
      for (const other of await main(page).getByRole("tab", { selected: false }).all()) await expect(other.locator("svg")).toBeHidden();
      const widths = () => main(page).getByRole("tab").evaluateAll((ts) => ts.map((t) => Math.round(t.getBoundingClientRect().width)));
      const before = await widths();
      const was = await tab.innerText();
      await main(page).getByRole("tab", { selected: false }).first().click();
      await expect(main(page).getByRole("tab", { selected: true })).not.toHaveText(was);
      expect(await widths()).toEqual(before);
      await main(page).getByRole("tab").first().click();
      const card = main(page).locator("button[aria-pressed=true]");
      await expect(card).toHaveCount(1);
      await expect.poll(() => card.evaluate((e) => getComputedStyle(e).boxShadow)).toMatch(/0px 0px 0px 2px/); // retries: the ring fades in
      await expect(card.locator("svg")).toBeVisible();
      await expect(card).toContainText("Showing");
      // Review (Dec 11): the selected card keeps its ring while hovered (the lift's glow is added to it).
      if (s.width === 1280) {
        await card.hover();
        await page.waitForTimeout(250);
        expect(await card.evaluate((e) => getComputedStyle(e).boxShadow)).toMatch(/0px 0px 0px 2px/);
      }
    });
  }
}

for (const s of SIZES) {
  test(`3. at ${s.width}: every listed tap target is at least 44 px tall`, async ({ page }) => {
    await open(page, "/programs", s);
    const names = main(page).locator("article h2 a");
    expect(await names.count()).toBeGreaterThan(3);
    for (const a of (await names.all()).slice(0, 4)) expect(await hitHeight(a), "Browse name").toBeGreaterThanOrEqual(44);

    await open(page, `/compare?ids=${TRIO}`, s);
    const chips = main(page).locator("section[aria-labelledby=comparing-title] ul h2 a");
    await expect(chips).toHaveCount(3);
    for (const a of await chips.all()) expect(await hitHeight(a), "Compare chip name").toBeGreaterThanOrEqual(44);
    // Changed Dec 11 (Lance, b-chart-read: "Remove the tip"; logged in docs/logs/chart-read.md): the X of Y figures were
    // 44 px because they were the tip's buttons. The tip is gone and the percent is on screen, so they're plain text:
    // nothing to tap, so no tap target to size.
    const led = main(page).getByRole("group", { name: "Where it led", exact: true });
    await expect(led.locator("li .num")).toHaveText([/^2 of 11 \(18%\)$/, /^6 of 7 \(86%\)$/, /^7 of 8 \(88%\)$/]);
    await expect(led.locator("button, a, [data-percent-trigger]")).toHaveCount(0);

    await open(page, "/programs/prog-cashout-crew", s);
    expect(await hitHeight(main(page).getByRole("link", { name: "← All programs" })), "← All programs").toBeGreaterThanOrEqual(44);

    await open(page, "/about/creator", s);
    expect(await hitHeight(main(page).getByRole("link", { name: "← Back to About" })), "← Back to About").toBeGreaterThanOrEqual(44);
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const s of SIZES) {
    test(`4. ${theme} at ${s.width}: Ari's card is violet (edge and label), AA`, async ({ page }) => {
      await open(page, `/ari?ids=${TRIO}`, s, theme);
      const card = main(page).locator("section[aria-labelledby=ari-panel-title]");
      const want = theme === "light" ? "rgb(109, 74, 224)" : "rgb(169, 155, 255)";
      expect(await card.evaluate((e) => getComputedStyle(e).borderTopColor)).toBe(want);
      const label = card.getByText("Ari is an AI explainer, not a case manager.");
      expect(await label.evaluate((e) => getComputedStyle(e).color)).toBe(want);
      const r = await contrastFailures(page, "main section[aria-labelledby=ari-panel-title]");
      expect(r.perRoot[0]).toBeGreaterThan(0);
      expect(r.fails).toEqual([]);
    });
  }
}

for (const s of SIZES) {
  test(`4. at ${s.width}: the landing's Meet Ari card is violet too (edge and label), AA`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto("/");
    const card = page.locator(".ari-card");
    await card.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    expect(await card.evaluate((e) => getComputedStyle(e).borderTopColor)).toBe("rgb(169, 155, 255)");
    expect(await card.getByText("AI guide", { exact: true }).evaluate((e) => getComputedStyle(e).color)).toBe("rgb(169, 155, 255)");
    const r = await contrastFailures(page, ".ari-card");
    expect(r.fails).toEqual([]);
  });

  test(`5. at ${s.width}: the landing pay tag is an outlined chip, not amber, and still big`, async ({ page }) => {
    await page.setViewportSize(s);
    await page.goto("/");
    const tags = page.locator('[data-flyer-part="pay"]');
    await expect(tags).toHaveCount(2);
    await tags.first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500); // the pop-in has run
    for (const t of await tags.all()) {
      const look = await t.evaluate((e) => {
        const c = getComputedStyle(e);
        return { bg: c.backgroundColor, border: parseFloat(c.borderTopWidth), size: parseFloat(c.fontSize), weight: Number(c.fontWeight) };
      });
      expect(look.bg).not.toBe(AMBER);
      expect(look.border).toBeGreaterThanOrEqual(2);
      expect(look.size).toBeGreaterThanOrEqual(20);
      expect(look.weight).toBeGreaterThanOrEqual(700);
      // Follow-up (Lance, Dec 11): pay is the strongest figure on the card: larger than the program name, at least as bold.
      const name = await t.evaluate((e) => {
        const h = getComputedStyle(e.closest("[data-flyer]")?.parentElement?.closest("li")?.querySelector("h3") ?? e);
        return { size: parseFloat(h.fontSize), weight: Number(h.fontWeight) };
      });
      expect(look.size).toBeGreaterThan(name.size);
      expect(look.weight).toBeGreaterThanOrEqual(name.weight);
    }
  });

  test(`6. at ${s.width}: program page labels are sentence case and 'Add to compare' is its one amber button`, async ({ page }) => {
    await open(page, "/programs/prog-cashout-crew", s);
    const caps = await main(page).evaluate((m) => [...m.querySelectorAll("*")].filter((e) => getComputedStyle(e).textTransform === "uppercase").length);
    expect(caps).toBe(0);
    await expect(main(page).getByRole("heading", { name: "Pay", exact: true })).toHaveText("Pay");
    const add = main(page).getByRole("button", { name: "Add to compare" });
    expect(await add.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(AMBER);
    // Every visible amber button or link on the page (the main nav's active cushion is the design system's, not a button).
    const ambers = () =>
      page.evaluate(
        (amber) =>
          [...document.querySelectorAll("a, button")]
            .filter((e) => !e.closest("nav[aria-label=Main]") && e.checkVisibility() && getComputedStyle(e).backgroundColor === amber)
            .map((e) => e.textContent?.trim()),
        AMBER,
      );
    expect(await ambers()).toEqual(["Add to compare"]);
    // Review (Dec 11): after a pick the main step is the bar's "Compare →"; "Remove from compare" is an outline button.
    await add.click();
    const remove = main(page).getByRole("button", { name: "Remove from compare" });
    await expect(remove).toBeVisible();
    await expect(remove).not.toHaveCSS("background-color", AMBER); // retries: the button fades over 150 ms
    await expect.poll(ambers).not.toContain("Remove from compare");
    expect((await ambers()).length).toBeLessThanOrEqual(1); // at most the bar's "Compare →"
    // "Send report" (Went through this program?) is not a second amber button, and both form buttons are 44 px.
    const share = main(page).getByRole("button", { name: /Share what happened/ });
    if (await share.count()) {
      await share.click();
      const send = main(page).getByRole("button", { name: "Send report" });
      await expect(send).toBeVisible();
      await expect(send).not.toHaveCSS("background-color", AMBER);
      expect((await send.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await main(page).getByRole("button", { name: "Cancel" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test(`1. at ${s.width}: Compare's 'Ask another AI' chips use the same ring + check`, async ({ page }) => {
    await open(page, `/compare?ids=${TRIO}`, s);
    const chip = main(page).locator("label:has(input[name=ask-outside-choice])").first();
    await chip.scrollIntoViewIfNeeded();
    await chip.click();
    const look = await chip.evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor, ring: getComputedStyle(e).boxShadow }));
    expect(look.ring).toMatch(/0px 0px 0px 2px/);
    expect(look.bg).not.toBe(AMBER);
    await expect(chip.getByText("✓")).toBeVisible();
    const other = main(page).locator("label:has(input[name=ask-outside-choice]:not(:checked))").first();
    await expect(other.getByText("✓")).toBeHidden();
  });
}
