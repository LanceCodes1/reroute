import { expect, test, type Page, type Route } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";
import fs from "node:fs";
import path from "node:path";
import { gotoWithClerkRetry, reloadWithClerkRetry, withClerkRetry } from "./helpers/clerkRetry";

// Frosted-glass Ari Copilot sheet (Lance, Dec 13): a translucent panel with backdrop blur and a soft violet glow edge. No layout or copy
// change. Text stays 4.5:1 and edges 3:1 in light and dark at 390 and 1280. Contrast is measured against the WORST backdrop the
// translucent panel could sit on: the page background itself and the theme's ink color (the most contrasting thing that can sit under it).
// The solid fallback (no backdrop-filter, or Reduce Transparency) is pinned by src/lib/copilot/__tests__/frostedCss.test.ts.
const SIZES = [
  { name: "390", width: 390, height: 844 },
  { name: "1280", width: 1280, height: 800 },
] as const;
const THEMES = ["light", "dark"] as const;
const email = process.env.E2E_CLERK_USER_EMAIL;
const requireAri = process.env.SMOKE_REQUIRE_ARI === "1";
const SHOTS = process.env.FROSTED_SHOTS === "1";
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
    const behinds: Record<string, number[]> = { "page background": pageBg, "ink under the glass": ink };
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
    return {
      out,
      backdrop: s.backdropFilter || (s as unknown as Record<string, string>).webkitBackdropFilter || "",
      bg: rgba(s.backgroundColor),
      border: rgba(s.borderTopColor),
      shadow: s.boxShadow,
      violet: rgba(getComputedStyle(document.documentElement).getPropertyValue("--ari-violet").trim() || "#000"),
    };
  });
}

for (const size of SIZES) {
  for (const theme of THEMES) {
    test.describe(`frosted ${size.name} ${theme}`, () => {
      test.use({ viewport: { width: size.width, height: size.height } });

      test("the sheet is translucent glass with a violet glow edge, and every word and control stays AA", async ({ page }) => {
        await page.route("**/api/copilot", async (route: Route) => {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ kind: "ok", reply: "Here is how those two compare.", action: { label: "Select programs", doing: "Ari is selecting those programs…", href: null, picks: compareAct.picks }, offer: compareAct, source: "model" }),
          });
        });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.addInitScript(([t]) => localStorage.setItem("reroute.theme", t as string), [theme]);
        await signIn(page, "/programs");
        await page.locator("button.ari-copilot-spark").click();
        await expect(bubble(page)).toBeVisible();
        await expect(bubble(page).getByRole("list", { name: "Things you can ask" })).toBeVisible();

        // First look: the starter chips, the field and the buttons.
        const a = await measure(page);
        expect(a.backdrop, "frosted: backdrop blur").toMatch(/blur\(/);
        expect(a.bg[3], "translucent, not a solid fill").toBeLessThan(0.95);
        expect(a.bg[3], "but still a readable panel").toBeGreaterThan(0.6);
        expect(a.border.slice(0, 3), "the edge is Ari's violet").toEqual(a.violet.slice(0, 3));
        expect(a.shadow, "a soft glow around it").not.toBe("none");
        if (SHOTS) {
          const dir = path.join(process.cwd(), "docs/review/frosted");
          fs.mkdirSync(dir, { recursive: true });
          await page.screenshot({ path: path.join(dir, `${size.name}-${theme}-chips.png`) });
        }

        // Second look: after a turn, the reply, the doing line, the offer button and Back.
        await bubble(page).getByRole("textbox").fill("pick cashout crew and night aide");
        await page.keyboard.press("Enter");
        await expect(bubble(page).getByRole("button", { name: "Open Compare" })).toBeVisible();
        const b = await measure(page);
        if (SHOTS) await page.screenshot({ path: path.join(process.cwd(), "docs/review/frosted", `${size.name}-${theme}-reply.png`) });

        for (const r of [...a.out, ...b.out]) {
          const min = r.what.startsWith("edge") ? 3 : 4.5;
          expect(r.ratio, `${r.what}: ${r.ratio.toFixed(2)} needs ${min}`).toBeGreaterThanOrEqual(min);
        }
        expect(a.out.some((r) => r.what.startsWith("edge sheet")) && a.out.some((r) => r.what.startsWith("text")), "the measure really saw text and edges").toBe(true);
      });
    });
  }
}
