import { expect, test, type Page } from "@playwright/test";

// U51 polish, round 1 (Lance, Dec 8). Read only: no Ari call, no sign-in, no database writes.
// Visible-only matches: the shell can briefly hold a hidden copy while it hydrates.
const LABEL = "Sample data, not real opportunities.";
const isDark = (page: Page) =>
  page.evaluate(() => document.documentElement.classList.contains("dark"));
const toggle = (page: Page) =>
  page
    .getByRole("banner")
    .getByRole("button", { name: /^(Dark mode|Light mode)$/ });
async function switchTo(page: Page, mode: "dark" | "light") {
  await expect(async () => {
    if ((await isDark(page)) !== (mode === "dark")) await toggle(page).click();
    expect(await isDark(page)).toBe(mode === "dark");
  }).toPass({ timeout: 10_000 });
}
const lum = (c: string) => {
  const [r, g, b] = c
    .match(/[\d.]+/g)!
    .slice(0, 3)
    .map(Number)
    .map((v) =>
      (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
    );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const road = (page: Page) =>
  page.locator("[data-road]").filter({ visible: true });
async function roadTopAt(page: Page, fraction: number) {
  await road(page).evaluate(
    (r, f) =>
      window.scrollTo({
        top:
          r.getBoundingClientRect().top +
          window.scrollY -
          window.innerHeight * f,
        behavior: "instant",
      }),
    fraction,
  );
  await page.waitForTimeout(350);
}
const light = (page: Page) =>
  road(page)
    .locator("svg")
    .filter({ visible: true })
    .locator("[data-road-light]");
const lightY = (page: Page) =>
  light(page).evaluate((g) => g.getBoundingClientRect().top + window.scrollY);

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`${viewport.width} px`, () => {
    test.use({ viewport });

    test("landing: flyers have no pin dot; the road is dark pavement with lit amber edges, a dashed center line and a light that travels as you scroll", async ({
      page,
    }) => {
      await page.goto("/");
      await expect(road(page)).toHaveCount(1);
      await page.waitForTimeout(800);
      // No pin dot on either flyer.
      const flyers = page
        .locator('a[href^="/programs/"]:has([data-flyer-part])')
        .filter({ visible: true });
      await expect(flyers).toHaveCount(2);
      for (const f of await flyers.all()) {
        expect(
          await f.evaluate(
            (a) =>
              [...a.querySelectorAll("span")].filter(
                (s) =>
                  s.className.includes("rounded-full") &&
                  s.className.includes("bg-action"),
              ).length,
          ),
        ).toBe(0);
      }
      const svg = road(page).locator("svg").filter({ visible: true });
      const widths = await svg.evaluate((s) => ({
        pave: parseFloat(
          s
            .querySelector("[data-road-pavement]")!
            .getAttribute("stroke-width")!,
        ),
        line: parseFloat(
          s.querySelector("[data-road-line]")!.getAttribute("stroke-width")!,
        ),
        dash: getComputedStyle(s.querySelector("[data-road-center]")!)
          .strokeDasharray,
      }));
      expect(widths.pave).toBeLessThan(widths.line);
      expect(widths.dash).not.toBe("none");
      // The light travels down the road as you scroll, and back up when you scroll up.
      await roadTopAt(page, 0.6);
      await expect(light(page)).toHaveCount(1);
      const y1 = await lightY(page);
      await roadTopAt(page, 0.1);
      const y2 = await lightY(page);
      expect(y2).toBeGreaterThan(y1 + 20);
      await roadTopAt(page, 0.6);
      expect(Math.abs((await lightY(page)) - y1)).toBeLessThan(12);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    });

    test("a program page has a 'Contact this program' card: sample, plain text, no call or email links", async ({
      page,
    }) => {
      await page.goto("/programs/prog-cashout-crew");
      const card = page
        .locator("section")
        .filter({
          has: page.getByRole("heading", { name: "Contact this program" }),
        })
        .filter({ visible: true });
      await expect(card).toHaveCount(1);
      await expect(card).toContainText("Sample contact, not real");
      await expect(card).toContainText(/555-01\d\d/);
      await expect(card).toContainText(/@[a-z0-9.-]+\.example/);
      await expect(card.getByRole("link")).toHaveCount(0);
      expect(
        await page
          .locator('main a[href^="tel:"], main a[href^="mailto:"]')
          .count(),
      ).toBe(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    });

    for (const mode of ["light", "dark"] as const) {
      test(`${mode}: Build my stack: two roomy glowing panels marked 1 and 2 that don't move; AA text on them`, async ({
        page,
      }) => {
        await page.goto("/stack");
        const first = page
          .getByRole("group", { name: "First program" })
          .filter({ visible: true });
        await expect(first).toHaveCount(1);
        await page.waitForTimeout(600);
        await switchTo(page, mode);
        for (const [name, step] of [
          ["First program", "1"],
          ["Second program", "2"], // U49: was "Second program (takes over)" (Lance approved)
        ] as const) {
          const g = page.getByRole("group", { name, exact: true }).filter({ visible: true });
          await expect(g.locator("[data-step]")).toHaveText(step);
          // R2 part C (Lance approved "the stack panel's look"): the glow is soft amber now (was teal), on the site's card style.
          expect(
            await g.evaluate((e) => getComputedStyle(e).boxShadow),
          ).toMatch(/255, 191, 71/);
          expect(
            await g.evaluate((e) => parseFloat(getComputedStyle(e).paddingTop)),
          ).toBeGreaterThanOrEqual(24);
          await g.hover();
          await page.waitForTimeout(250);
          expect(await g.evaluate((e) => getComputedStyle(e).transform)).toBe(
            "none",
          );
          const [fg, bg] = await g
            .locator("label")
            .first()
            .evaluate((l) => [
              getComputedStyle(l).color,
              getComputedStyle(l.closest("fieldset")!).backgroundColor,
            ]);
          expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  });
}

test.describe("the Sample data label sits on the right, beside the switch and Sign in", () => {
  for (const width of [768, 1024, 1280]) {
    for (const sidebar of ["open", "closed"] as const) {
      test(`${width} px, sidebar ${sidebar}: nothing overlaps; small, bold, readable plain text in both modes`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto("/programs");
        await page.locator("h1").filter({ visible: true }).first().waitFor();
        await page.waitForTimeout(600);
        if (sidebar === "closed") {
          await page.getByRole("button", { name: "Sidebar" }).click();
          await expect(
            page.getByRole("button", { name: "Sidebar" }),
          ).toHaveAttribute("aria-expanded", "false");
        }
        for (const mode of ["light", "dark"] as const) {
          await switchTo(page, mode);
          const label = page
            .getByRole("banner")
            .getByText(LABEL, { exact: true });
          // Measured once the header has settled after hydration (the switch and Sign in render on the client).
          await expect(async () => {
            const l = (await label.boundingBox())!;
            const logo = (await page
              .getByRole("link", { name: "Reroute home" })
              .filter({ visible: true })
              .boundingBox())!;
            const t = (await toggle(page).boundingBox())!;
            const auth = (await page
              .getByRole("banner")
              .getByRole("link", { name: /Sign (in|out)/ })
              .boundingBox())!;
            const header = (await page.getByRole("banner").boundingBox())!;
            expect(l.x).toBeGreaterThan(logo.x + logo.width + 8);
            expect(l.x + l.width).toBeLessThanOrEqual(t.x - 4); // left of the switch, never under it
            expect(t.x - (l.x + l.width)).toBeLessThanOrEqual(24); // right beside it
            expect(t.x + t.width).toBeLessThanOrEqual(auth.x);
            expect(l.x + l.width / 2).toBeGreaterThan(width / 2); // on the right half
            expect(l.y).toBeGreaterThanOrEqual(header.y);
            expect(l.y + l.height).toBeLessThanOrEqual(
              header.y + header.height,
            );
            expect(header.height).toBe(56);
          }).toPass({ timeout: 10_000 });
          const s = await label.evaluate((e) => {
            const c = getComputedStyle(e);
            return {
              weight: Number(c.fontWeight),
              size: parseFloat(c.fontSize),
              color: c.color,
              bg: getComputedStyle(e.closest("header")!).backgroundColor,
              border: c.borderTopWidth,
              fill: c.backgroundColor,
              tag: e.closest("button, a") === null,
            };
          });
          expect(s.weight).toBeGreaterThanOrEqual(700);
          expect(s.size).toBeLessThanOrEqual(14);
          expect(s.border).toBe("0px");
          expect(s.fill).toBe("rgba(0, 0, 0, 0)");
          expect(s.tag).toBe(true);
          expect(ratio(s.color, s.bg)).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  }
});

test("the admin guide is for admins only: signed out, /navigator doesn't show it", async ({
  page,
}) => {
  await page.goto("/navigator");
  await expect(
    page
      .getByText("Sign in to use Admin · Navigator tools.")
      .filter({ visible: true }),
  ).toBeVisible();
  await expect(page.getByText("How this works")).toHaveCount(0);
});

test.describe("Reduce Motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });

  test("the road is fully lit and still: no travelling light, every stop lit", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(road(page)).toHaveCount(1);
    await page.waitForTimeout(800);
    for (const f of [1, 0.4, -1]) {
      await roadTopAt(page, f);
      await expect(light(page)).toHaveCount(0);
      expect(
        await road(page)
          .locator("a[data-lit]")
          .evaluateAll((els) => els.map((e) => e.getAttribute("data-lit"))),
      ).toEqual(["true", "true", "true", "true"]);
    }
  });
});
