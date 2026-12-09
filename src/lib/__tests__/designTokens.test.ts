import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, luminance } from "@/lib/contrast";

// Reads the real stylesheet, so a token change that breaks contrast fails here (docs/design/DESIGN-SYSTEM.md, section 1).
const css = readFileSync("src/app/globals.css", "utf8");

// Every block with this selector (the stylesheet has a second :root / .dark block for the Path Builder colors).
function blocks(selector: string): string[] {
  const out: string[] = [];
  for (let at = css.indexOf(`\n${selector} {`); at >= 0; at = css.indexOf(`\n${selector} {`, at + 1)) {
    out.push(css.slice(at, css.indexOf("\n}", at)));
  }
  if (out.length === 0) throw new Error(`globals.css has no ${selector} block`);
  return out;
}

function tokens(selector: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const blk of blocks(selector)) {
    for (const m of blk.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1]] = m[2].toUpperCase();
  }
  return out;
}

const modes = { light: tokens(":root"), dark: tokens(".dark") } as const;

// [foreground token, background token, minimum ratio]. 4.5 = text, 3 = control edges, focus rings and graphics.
const PAIRS: [string, string, number][] = [
  ["foreground", "background", 4.5],
  ["foreground", "card", 4.5],
  ["card-foreground", "card", 4.5],
  ["popover-foreground", "popover", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "card", 4.5],
  ["muted-foreground", "muted", 4.5],
  ["foreground", "muted", 4.5],
  ["accent-foreground", "accent", 4.5],
  ["primary", "background", 4.5], // links and accent text
  ["primary", "card", 4.5],
  ["primary-foreground", "primary", 4.5],
  ["action-foreground", "action", 4.5],
  ["secondary-foreground", "secondary", 4.5],
  ["teal-text", "background", 4.5],
  ["teal-text", "card", 4.5],
  ["destructive", "background", 4.5],
  ["destructive", "card", 4.5],
  ["destructive", "muted", 4.5],
  ["destructive-foreground", "destructive", 4.5],
  ["edge", "background", 3],
  ["edge", "card", 3],
  ["focus", "background", 3],
  ["focus", "card", 3],
  ["focus", "action", 3], // light only: in dark the ring is amber too, but it sits 2 px off the button, with the page showing in the gap
  ["path-1", "card", 3],
  ["path-2", "card", 3],
  ["path-3", "card", 3],
  ["path-1", "background", 3],
  ["path-2", "background", 3],
  ["path-3", "background", 3],
];

describe("design tokens (globals.css)", () => {
  for (const [mode, t] of Object.entries(modes)) {
    describe(mode, () => {
      for (const [fg, bg, min] of PAIRS) {
        if (mode === "dark" && fg === "focus" && bg === "action") continue;
        it(`${fg} on ${bg} is at least ${min}:1`, () => {
          expect(t[fg], `--${fg} is a hex token`).toBeDefined();
          expect(t[bg], `--${bg} is a hex token`).toBeDefined();
          expect(contrastRatio(t[fg], t[bg])).toBeGreaterThanOrEqual(min);
        });
      }
    });
  }

  it("Signal Amber is the action fill in both modes, and its label is always dark (never white)", () => {
    for (const t of Object.values(modes)) {
      expect(t.action).toBe("#FFBF47");
      expect(luminance(t["action-foreground"])).toBeLessThan(0.05);
    }
  });

  it("uses the approved palette", () => {
    expect(modes.light.background).toBe("#F6F5F0");
    expect(modes.light.foreground).toBe("#101820");
    expect(modes.light.card).toBe("#FFFFFF");
    expect(modes.light.primary).toBe("#995000");
    expect(modes.light["muted-foreground"]).toBe("#5F6B76");
    expect(modes.dark.background).toBe("#101820");
    expect(modes.dark.card).toBe("#202D38");
    expect(modes.dark["muted-foreground"]).toBe("#8D9AA4");
    expect(modes.dark["teal-text"]).toBe("#1FB5A7");
    expect(modes.dark.secondary).toBe("#00A496");
    expect(modes.light.destructive).toBe("#B3261E");
    expect(modes.dark.destructive).toBe("#FF8A80");
  });

  // Changed Dec 9 (Round 3, Lance approved: tests that pin the old --path-3): the third path went from pink to teal-green
  // (color roles: amber = main action, teal-green = the other option, violet = Ari). Still exact values, both modes.
  it("keeps the Path Builder line colors exactly as set", () => {
    expect([modes.light["path-1"], modes.light["path-2"], modes.light["path-3"]]).toEqual(["#0072B2", "#B35900", "#00796F"]);
    expect([modes.dark["path-1"], modes.dark["path-2"], modes.dark["path-3"]]).toEqual(["#56B4E9", "#E69F00", "#2EC4A0"]);
  });

  it("registers the new tokens with Tailwind", () => {
    for (const name of ["action", "action-foreground", "teal-text", "edge", "focus"]) {
      expect(css, `--color-${name}`).toContain(`--color-${name}: var(--${name});`);
    }
  });
});

describe("focus ring", () => {
  it("is one global solid 3px ring in --focus, 2px off the control, and not inside @layer", () => {
    const at = css.indexOf("\n:focus-visible {");
    expect(at).toBeGreaterThan(0);
    const rule = css.slice(at, css.indexOf("\n}", at));
    expect(rule).toContain("outline: 3px solid var(--focus);");
    expect(rule).toContain("outline-offset: 2px;");
    // Not nested in a layer: the text before the rule has as many "{" as "}" (everything above it is closed).
    const before = css.slice(0, at);
    expect((before.match(/{/g) ?? []).length).toBe((before.match(/}/g) ?? []).length);
  });

  it("no component still uses the old translucent focus ring", () => {
    const files = execSync("grep -rlE 'focus-visible:(ring-ring|ring-3|ring-2|border-ring)' src --include='*.tsx' || true", {
      encoding: "utf8",
    }).trim();
    expect(files).toBe("");
  });
});

describe("form fields", () => {
  it("--input is the 3:1 control edge, so nothing may use it as a fill (bg-input would be a dark gray block)", () => {
    const files = execSync("grep -rlE 'bg-input' src --include='*.tsx' || true", { encoding: "utf8" }).trim();
    expect(files).toBe("");
  });
});
