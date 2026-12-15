import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/contrast";
import { FILLED_FIELD, FILLED_LINE, fillScrollBehavior, isFilledField } from "@/lib/flyer/fillCue";

// Send a flyer (Lance, Dec 15): after Ari's draft fills the form, the page glides to Program name (a jump under Reduce
// Motion), one polite line says Ari filled them, and filled fields stand out from empty ones. AA in light and dark.
const src = (f: string) => readFileSync(f, "utf8");
const css = src("src/app/globals.css");
function tokens(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (let at = css.indexOf(`\n${selector} {`); at >= 0; at = css.indexOf(`\n${selector} {`, at + 1)) {
    const blk = css.slice(at, css.indexOf("\n}", at));
    for (const m of blk.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1]] = m[2].toUpperCase();
  }
  return out;
}
const modes = { light: tokens(":root"), dark: tokens(".dark") };

describe("1. the line above the form", () => {
  it("says exactly Lance's words", () => {
    expect(FILLED_LINE).toBe("Ari filled these from the flyer. Check them before you send.");
  });

  it("FlyerDrop shows it in a polite status region, only on the participant page (fillCue)", () => {
    const fd = src("src/components/FlyerDrop.tsx");
    expect(fd).toMatch(/FILLED_LINE/);
    expect(fd).toMatch(/data-flyer-filled-line/);
    expect(fd).toMatch(/role="status"/);
    expect(src("src/app/flyer-drop/page.tsx")).toMatch(/\bfillCue\b/);
  });
});

// Changed Dec 15 (Lance, Dec 15: land on the AI draft banner): the scroll target was Program name; now the banner, with the
// line and Program name under it.
describe("2. the scroll to the AI draft banner", () => {
  it("scrolls to the banner, and the line sits between the banner and the form", () => {
    const fd = src("src/components/FlyerDrop.tsx");
    expect(fd).toMatch(/querySelector\(["']\[data-form-notice\]["']\)\?\.scrollIntoView/);
    expect(fd).not.toMatch(/data-field="name"\]'\)\?\.scrollIntoView/);
    const banner = fd.indexOf("<FormNotice");
    const line = fd.indexOf("data-flyer-filled-line");
    const form = fd.indexOf("<ProgramForm\n");
    expect(banner).toBeGreaterThan(0);
    expect(banner).toBeLessThan(line);
    expect(line).toBeLessThan(form);
  });

  it("the banner keeps its look in one place (ProgramForm's FormNotice) and leaves room above it", () => {
    const pf = src("src/components/ProgramForm.tsx");
    expect(pf).toMatch(/export function FormNotice/);
    expect(src("src/components/FlyerDrop.tsx")).toMatch(/<FormNotice[^>]*scroll-mt-4/);
  });

  it("glides normally and jumps under Reduce Motion", () => {
    expect(fillScrollBehavior(false)).toBe("smooth");
    expect(fillScrollBehavior(true)).toBe("instant");
  });

  it("never moves focus into a field on its own", () => {
    const fd = src("src/components/FlyerDrop.tsx");
    expect(fd).not.toMatch(/\.focus\(/);
  });
});

describe("3. filled vs empty", () => {
  it.each([
    ["name", "Pier Nine Kitchen Crew", true],
    ["name", "", false],
    ["name", "   ", false],
    ["area", undefined, false],
    ["payType", "hourly", true],
    ["payType", "not_specified", false],
    ["payPeriod", "", false],
    ["payPeriod", "week", true],
    ["conditionsStatus", "unknown", false],
    ["conditionsStatus", "reported", true],
  ] as const)("%s = %j is filled: %s", (key, value, filled) => {
    expect(isFilledField(key, value)).toBe(filled);
  });

  it("the filled look: darker border, soft shadow, faint tint, medium weight; nothing changes the empty border", () => {
    expect(FILLED_FIELD).toBe("data-[ari-filled]:border-foreground data-[ari-filled]:shadow-sm data-[ari-filled]:bg-filled! data-[ari-filled]:font-medium");
  });

  it("ProgramForm marks filled fields only when asked (markFilled) and updates the mark as the person types or clears", () => {
    const pf = src("src/components/ProgramForm.tsx");
    expect(pf).toMatch(/markFilled/);
    expect(pf).toMatch(/onInput=/);
    expect(pf).toMatch(/toggleAttribute\("data-ari-filled"/);
    expect(pf).toMatch(/\$\{FILLED_FIELD\}|FILLED_FIELD\b/);
  });

  it("the empty border token is unchanged (never lightened)", () => {
    expect(modes.light.input).toBe("#5F6B76");
    expect(modes.dark.input).toBe("#8D9AA4");
  });
});

describe("4. AA in light and dark", () => {
  // Light fields sit on the page; dark ones on the card color (the Input's dark:bg-card).
  const under = { light: modes.light.background, dark: modes.dark.card };
  for (const mode of ["light", "dark"] as const) {
    const t = modes[mode];
    it(`${mode}: the tint exists and is faint (close to what's under it)`, () => {
      expect(t.filled).toMatch(/^#[0-9A-F]{6}$/);
      expect(contrastRatio(t.filled, under[mode])).toBeLessThan(1.2);
    });
    it(`${mode}: text on the tint 4.5:1 or more`, () => {
      expect(contrastRatio(t.foreground, t.filled)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: the filled border 3:1 against the tint and what's around it`, () => {
      expect(contrastRatio(t.foreground, t.filled)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(t.foreground, under[mode])).toBeGreaterThanOrEqual(3);
    });
    it(`${mode}: the empty border still 3:1 against what's under it`, () => {
      expect(contrastRatio(t.input, under[mode])).toBeGreaterThanOrEqual(3);
    });
  }
});
