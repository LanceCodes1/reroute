import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import fs from "node:fs";
import path from "node:path";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// Ari Copilot sheet fix (Lance, Dec 13, 11:12 PM): the frosted look is out. The sheet is a SOLID surface that stands apart from the cards, fits
// without inner scroll (header always whole), and is about 380 px wide above the spark. Text stays 4.5:1 and edges 3:1, light and dark.
const SIZES = [
  { name: "1280x800", width: 1280, height: 800 },
  { name: "1920x1080", width: 1920, height: 1080 },
] as const;
const THEMES = ["light", "dark"] as const;
const email = process.env.E2E_CLERK_USER_EMAIL;
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const SHOTS = process.env.SHEET_SHOTS === "1";
const bubble = (page: Page) => page.getByRole("dialog", { name: "Ari Copilot" });
const compareAct = { label: "Open Compare", doing: "Ari is opening Compare…", href: "/compare?ids=prog-cashout-crew,prog-night-aide", picks: ["prog-cashout-crew", "prog-night-aide"] };

async function signIn(page: Page, to: string) {
  if (!email) {
    expect(requireAri, "SMOKE_REQUIRE_ARI=1 but E2E_CLERK_USER_EMAIL is not set").toBe(false);
    test.skip(true, "E2E_CLERK_USER_EMAIL not set; signed-in frosted test skipped");
  }
  test.setTimeout(Math.max(test.info().timeout, 120_000));
  await gotoWithClerkRetry(page, to);
  await withClerkRetry(() => clerk.signIn({ page, emailAddress: email! }), page);
  await reloadWithClerkRetry(page);
  await page.locator("h1").filter({ visible: true }).first().waitFor();
}

// Measured in the page: every visible text element and control edge inside the sheet, against each backdrop in `behinds`.
async function measure(page: Page) {
  return page.evaluate(() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 1;
    const cx = cv.getContext("2d", { willReadFrequently: true })!;
    const rgba = (c: string): [number, number, number, number] => {
      cx.clearRect(0, 0, 1, 1);
      cx.fillStyle = "#000";
      cx.fillStyle = c;
      cx.fillRect(0, 0, 1, 1);
      const d = cx.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    const over = (top: number[], under: number[]) => {
      const a = top[3] ?? 1;
      return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a));
    };
    const lum = (c: number[]) => {
      const f = c.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
    };
    const ratio = (a: number[], b: number[]) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    const dlg = document.querySelector('[role="dialog"][aria-label="Ari Copilot"], [role="dialog"]') as HTMLElement;
    const pageBg = rgba(getComputedStyle(document.body).backgroundColor).slice(0, 3);
    const ink = rgba(getComputedStyle(document.body).color).slice(0, 3);
    const behinds: Record<string, number[]> = { "page background": pageBg };
    void ink;
    // The color an element really sits on: its own and its ancestors' backgrounds up to the sheet, then the sheet over the backdrop.
    const bgFor = (el: Element, behind: number[]) => {
      const chain: Element[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        chain.push(e);
        if (e === dlg) break;
      }
      let under = behind;
      for (let i = chain.length - 1; i >= 0; i--) {
        const b = rgba(getComputedStyle(chain[i]).backgroundColor);
        if (b[3] > 0) under = over(b, under);
      }
      return under;
    };
    const out: { what: string; ratio: number }[] = [];
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
    };
    const label = (el: Element) => `${el.tagName.toLowerCase()} "${(el.textContent ?? el.getAttribute("aria-label") ?? "").trim().slice(0, 28)}"`;
    for (const [bn, behind] of Object.entries(behinds)) {
      // Text (4.5:1): every element with its own text node, not disabled.
      for (const el of dlg.querySelectorAll("*")) {
        if (!visible(el) || (el as HTMLButtonElement).disabled || el.classList.contains("sr-only")) continue;
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim());
        if (!own) continue;
        const fg = rgba(getComputedStyle(el).color);
        const bg = bgFor(el, behind);
        out.push({ what: `text ${label(el)} on ${bn}`, ratio: ratio(over(fg, bg), bg) });
      }
      // Edges (3:1): the sheet's own border, and the border of each field and button, against what is just outside it.
      // Edges sit OUTSIDE the glass, so the blur never changes what they are against: the page itself (not the ink-under-glass case).
      const edge = (el: Element, name: string) => {
        if (bn !== "page background") return;
        const s = getComputedStyle(el);
        if (!visible(el) || parseFloat(s.borderTopWidth) === 0) return;
        const outside = el === dlg ? behind : bgFor(el.parentElement!, behind);
        out.push({ what: `edge ${name} ${label(el)} on ${bn}`, ratio: ratio(over(rgba(s.borderTopColor), outside), outside) });
      };
      edge(dlg, "sheet");
      for (const el of dlg.querySelectorAll("input, button, textarea")) {
        const s = getComputedStyle(el);
        const hasFill = rgba(s.backgroundColor)[3] > 0 && ratio(rgba(s.backgroundColor).slice(0, 3), bgFor(el.parentElement!, behind)) >= 3;
        if (!hasFill && !(el as HTMLButtonElement).disabled) edge(el, "control");
      }
    }
    const s = getComputedStyle(dlg);
    const sb = dlg.getBoundingClientRect();
    const h2 = dlg.querySelector("h2")!.getBoundingClientRect();
    const sheetBg = rgba(s.backgroundColor);
    const card = rgba(getComputedStyle(document.documentElement).getPropertyValue("--card").trim() || "#fff");
    return {
      out,
      backdrop: s.backdropFilter || "",
      bgAlpha: sheetBg[3],
      step: Math.abs(sheetBg[0] - card[0]) + Math.abs(sheetBg[1] - card[1]) + Math.abs(sheetBg[2] - card[2]),
      border: rgba(s.borderTopColor),
      borderWidth: parseFloat(s.borderTopWidth),
      shadow: s.boxShadow,
      violet: rgba(getComputedStyle(document.documentElement).getPropertyValue("--ari-violet").trim() || "#000"),
      box: { x: sb.x, y: sb.y, w: sb.width, h: sb.height },
      h2: { x: h2.x, y: h2.y, w: h2.width, h: h2.height },
      selfScroll: dlg.scrollHeight - dlg.clientHeight,
      vw: window.innerWidth,
      vh: window.innerHeight,
    };
  });
}

const LONG = "Here is how those two compare. ".repeat(14);

async function stubAndOpen(page: Page, theme: string, reply: string) {
  await page.route("**/api/copilot", async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ kind: "ok", reply, action: { label: "Select programs", doing: "Ari is selecting those programs…", href: null, picks: compareAct.picks }, offer: compareAct, source: "model" }),
    });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(([t]) => localStorage.setItem("reroute.theme", t as string), [theme]);
  await signIn(page, "/programs");
  await page.locator("button.ari-copilot-spark").click();
  await expect(bubble(page)).toBeVisible();
  await expect(bubble(page).getByRole("list", { name: "Things you can ask" })).toBeVisible();
}
const inside = (r: { x: number; y: number; width: number; height: number }, o: { x: number; y: number; w: number; h: number }) =>
  r.x >= o.x - 0.5 && r.y >= o.y - 0.5 && r.x + r.width <= o.x + o.w + 0.5 && r.y + r.height <= o.y + o.h + 0.5;

for (const size of SIZES) {
  for (const theme of THEMES) {
    test.describe(`sheet ${size.name} ${theme}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test("a solid surface that stands apart, about 380 px wide above the spark; everything shows without scrolling the sheet; AA", async ({ page }) => {
        await stubAndOpen(page, theme, "Here is how those two compare.");
        const a = await measure(page);
        const vp = { x: 0, y: 0, w: a.vw, h: a.vh };
        expect(a.backdrop, "no blur").toMatch(/^(none)?$/);
        expect(a.bgAlpha, "solid, not see-through").toBe(1);
        expect(a.step, "one clear step off the card color").toBeGreaterThanOrEqual(30);
        expect(a.borderWidth, "2 px edge").toBe(2);
        expect(a.border.slice(0, 3), "the edge is Ari's violet").toEqual(a.violet.slice(0, 3));
        expect(a.shadow, "glow and shadow").not.toBe("none");
        expect(a.box.w, "about 380 px wide").toBeGreaterThanOrEqual(376);
        expect(a.box.w).toBeLessThanOrEqual(384);
        expect(inside({ x: a.box.x, y: a.box.y, width: a.box.w, height: a.box.h }, vp), "inside the viewport").toBe(true);
        expect(a.selfScroll, "the sheet itself does not scroll").toBeLessThanOrEqual(1);
        expect(inside({ x: a.h2.x, y: a.h2.y, width: a.h2.w, height: a.h2.h }, { x: a.box.x, y: a.box.y, w: a.box.w, h: a.box.h }), "the Ari Copilot title is whole").toBe(true);

        // Anchored bottom-right, just above the spark.
        const sp = (await page.locator("button.ari-copilot-spark").boundingBox())!;
        // Lance, Dec 14: the spark is hidden while the sheet is open, so the sheet takes the spark's place: bottom edges line up.
        expect(Math.abs(a.box.y + a.box.h - (sp.y + sp.height)), "sits where the spark was").toBeLessThanOrEqual(2);
        expect(Math.abs(a.box.x + a.box.w - (sp.x + sp.width)), "right edges line up").toBeLessThanOrEqual(2);

        // Chips, field, mic, Send and the voice row all show inside the sheet.
        const sheet = { x: a.box.x, y: a.box.y, w: a.box.w, h: a.box.h };
        for (const loc of [
          bubble(page).getByRole("list", { name: "Things you can ask" }),
          bubble(page).getByRole("textbox"),
          bubble(page).getByRole("button", { name: "Talk to Ari" }),
          bubble(page).getByRole("button", { name: "Send", exact: true }),
          bubble(page).getByText(/browser turns speech into text/i),
        ]) {
          await expect(loc).toBeVisible();
          expect(inside((await loc.boundingBox())!, sheet)).toBe(true);
        }
        if (SHOTS) {
          const dir = path.join(process.cwd(), "docs/review/sheet-fix");
          fs.mkdirSync(dir, { recursive: true });
          await page.screenshot({ path: path.join(dir, `${size.name}-${theme}-chips.png`) });
        }

        await bubble(page).getByRole("textbox").fill("pick cashout crew and night aide");
        await page.keyboard.press("Enter");
        await expect(bubble(page).getByRole("button", { name: "Open Compare" })).toBeVisible();
        const b = await measure(page);
        expect(b.selfScroll).toBeLessThanOrEqual(1);
        if (SHOTS) await page.screenshot({ path: path.join(process.cwd(), "docs/review/sheet-fix", `${size.name}-${theme}-reply.png`) });

        for (const r of [...a.out, ...b.out]) {
          const min = r.what.startsWith("edge") ? 3 : 4.5;
          expect(r.ratio, `${r.what}: ${r.ratio.toFixed(2)} needs ${min}`).toBeGreaterThanOrEqual(min);
        }
        expect(a.out.some((r) => r.what.startsWith("edge sheet")) && a.out.some((r) => r.what.startsWith("text")), "the measure really saw text and edges").toBe(true);
      });
    });
  }
}

test.describe("sheet on a short screen", () => {
  test.use({ viewport: { width: 1280, height: 520 } });
  test("only the reply area scrolls: the sheet stays inside the viewport and the title, field and Send stay whole", async ({ page }) => {
    await stubAndOpen(page, "light", LONG);
    await bubble(page).getByRole("textbox").fill("pick cashout crew and night aide");
    await page.keyboard.press("Enter");
    await expect(bubble(page).getByText("Ari is selecting those programs…")).toBeVisible();
    const m = await measure(page);
    expect(inside({ x: m.box.x, y: m.box.y, width: m.box.w, height: m.box.h }, { x: 0, y: 0, w: m.vw, h: m.vh }), "inside the viewport").toBe(true);
    expect(m.selfScroll, "the sheet itself does not scroll").toBeLessThanOrEqual(1);
    const sheet = { x: m.box.x, y: m.box.y, w: m.box.w, h: m.box.h };
    for (const loc of [bubble(page).getByRole("heading", { name: "Ari Copilot" }), bubble(page).getByRole("textbox"), bubble(page).getByRole("button", { name: "Send", exact: true })]) {
      expect(inside((await loc.boundingBox())!, sheet)).toBe(true);
    }
    expect(await bubble(page).locator("[data-copilot-scroll]").evaluate((el) => el.scrollHeight > el.clientHeight), "the reply area is what scrolls").toBe(true);
  });
});
