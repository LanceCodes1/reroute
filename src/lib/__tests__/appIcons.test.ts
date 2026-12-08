import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// B2 polish (Lance, Dec 7): the site's icons are a Reroute mark (Signal Amber tile, dark R), not Next.js's default "N".
// Claude shows a site's /favicon.ico for its connectors.
const NEXT_DEFAULT_FAVICON_SHA256 = "c28fdd2a4f31e2dc64f653962286da5c82a4cdfc518b242d32812c624e9a19a4"; // create-next-app's favicon.ico
const sha = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");

function pngSize(buf: Buffer) {
  expect(buf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

describe("site icons", () => {
  // Lance picked option 3 (Dec 7): an "R" drawn as one thick road, Midnight on an amber tile.
  it("has the Road R icon in the brand colors, readable at 16 px (a solid tile, one thick road stroke, no text or tiny detail)", () => {
    const svg = readFileSync("src/app/icon.svg", "utf8");
    expect(svg).toContain('fill="#FFBF47"'); // Signal Amber tile
    expect(svg).toContain('stroke="#101820"'); // Midnight Asphalt road
    expect(svg).toContain('stroke-linecap="round"');
    expect(Number(svg.match(/stroke-width="([\d.]+)"/)?.[1])).toBeGreaterThanOrEqual(4); // thick at 16 px
    expect(svg).not.toMatch(/<text|font-family|<image/);
    expect(svg).toMatch(/viewBox="0 0 32 32"/);
  });

  it("has a 180 px Apple icon", () => {
    expect(pngSize(readFileSync("src/app/apple-icon.png"))).toEqual({ w: 180, h: 180 });
  });

  it("favicon.ico is ours: 16, 32 and 48 px images, and not the Next.js default", () => {
    const ico = readFileSync("src/app/favicon.ico");
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    const count = ico.readUInt16LE(4);
    const sizes = Array.from({ length: count }, (_, i) => ico[6 + i * 16] || 256).sort((a, b) => a - b);
    expect(sizes).toEqual([16, 32, 48]);
    expect(sha("src/app/favicon.ico")).not.toBe(NEXT_DEFAULT_FAVICON_SHA256);
  });

  it("the create-next-app placeholder images are gone", () => {
    for (const f of ["next.svg", "vercel.svg", "file.svg", "globe.svg", "window.svg"]) expect(existsSync(`public/${f}`), f).toBe(false);
  });
});
