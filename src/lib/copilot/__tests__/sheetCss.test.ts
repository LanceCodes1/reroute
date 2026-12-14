import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The Ari Copilot sheet must stand apart (Lance, Dec 13, 11:12 PM): a SOLID surface, a clear 2 px violet edge, a glow and a strong shadow;
// no see-through blur. About 380 px wide, and it never grows past the viewport (only the reply area scrolls).
const css = readFileSync(path.join(process.cwd(), "src/components/AriCopilot.css"), "utf8");
const topRule = (selector: string) => {
  const i = css.indexOf(`\n${selector} {`) + 1;
  return i === 0 ? "" : css.slice(i, css.indexOf("\n}", i) + 2);
};

describe("Ari Copilot sheet CSS", () => {
  const r = topRule(".ari-copilot-bubble");
  it("is a solid surface one step off the card color: no translucency, no backdrop blur anywhere", () => {
    expect(r).toMatch(/background:\s*color-mix\(in srgb,\s*var\(--ari-violet\)\s*\d+%,\s*var\(--card\)\)/);
    expect(r).not.toMatch(/transparent/);
    expect(css).not.toMatch(/backdrop-filter/);
  });
  it("has a 2 px violet edge, a soft violet glow and a strong shadow", () => {
    expect(r).toMatch(/border:\s*2px solid var\(--ari-violet\)/);
    expect(r).toMatch(/box-shadow:[^;]*var\(--ari-glow\)/);
    expect(r).toMatch(/rgb\(0 0 0 \/ 0\.[3-9]/);
  });
  it("is about 380 px wide and never taller than the viewport", () => {
    expect(r).toMatch(/width:\s*min\(23\.75rem,\s*calc\(100vw - 1\.5rem\)\)/);
    expect(r).toMatch(/max-height:\s*calc\(100dvh/);
  });
});
