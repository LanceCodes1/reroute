import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Frosted-glass sheet (Lance, Dec 13). Chromium here supports backdrop-filter, so the two solid fallbacks can't be seen live: pin them in the CSS.
const css = readFileSync(path.join(process.cwd(), "src/components/AriCopilot.css"), "utf8");
const rule = (selectorStart: string) => {
  const i = css.indexOf(`\n${selectorStart}`) + 1; // a top-level rule, not the one nested in a media query
  if (i === 0) return "";
  if (i < 0) return "";
  return css.slice(i, css.indexOf("}", i) + 1);
};

describe("frosted Ari Copilot sheet CSS", () => {
  it("is translucent with a backdrop blur and Ari's violet glow edge, from the existing tokens", () => {
    const r = rule(".ari-copilot-bubble {");
    expect(r).toMatch(/backdrop-filter:\s*blur\(/);
    expect(r).toMatch(/-webkit-backdrop-filter:\s*blur\(/);
    expect(r).toMatch(/background:\s*color-mix\(in srgb,\s*var\(--card\)\s*\d+%,\s*transparent\)/);
    expect(r).toMatch(/border-color:\s*var\(--ari-violet\)/);
    expect(r).toMatch(/box-shadow:[^;]*var\(--ari-glow\)/);
  });

  it("falls back to a solid fill when backdrop-filter is not supported", () => {
    const i = css.indexOf("@supports not");
    expect(i).toBeGreaterThan(-1);
    const block = css.slice(i, css.indexOf("}\n}", i) + 3);
    expect(block).toMatch(/backdrop-filter/);
    expect(block).toMatch(/\.ari-copilot-bubble\s*{[^}]*background:\s*var\(--card\)/);
  });

  it("falls back to a solid fill with no blur when Reduce Transparency is on", () => {
    const i = css.indexOf("@media (prefers-reduced-transparency: reduce)");
    expect(i).toBeGreaterThan(-1);
    const block = css.slice(i, css.indexOf("}\n}", i) + 3);
    expect(block).toMatch(/\.ari-copilot-bubble\s*{[^}]*background:\s*var\(--card\)/);
    expect(block).toMatch(/backdrop-filter:\s*none/);
  });
});
