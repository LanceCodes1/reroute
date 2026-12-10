import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

// B2 polish (Lance, Dec 7): the site's icons are the Reroute mark, not Next.js's default "N".
// Claude shows a site's /favicon.ico for its connectors.
const NEXT_DEFAULT_FAVICON_SHA256 = "c28fdd2a4f31e2dc64f653962286da5c82a4cdfc518b242d32812c624e9a19a4"; // create-next-app's favicon.ico
const sha = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");

function pngSize(buf: Buffer) {
  expect(buf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

describe("site icons", () => {
  // Brand kit v1 (Dec 9, Lance OK via the approved plan; logged in docs/logs/brand-kit.md): the kit's R icons replace the
  // Dec 7 road-R tile, so the old icon.svg assertions are replaced by checks on the kit files.
  it("uses the kit's 512 px icon and no leftover icon.svg (one icon link, not two)", () => {
    expect(pngSize(readFileSync("src/app/icon.png"))).toEqual({ w: 512, h: 512 });
    expect(existsSync("src/app/icon.svg")).toBe(false);
    expect(sha("src/app/icon.png")).toBe(sha("public/brand/icon-512.png"));
  });

  it("has a 180 px Apple icon from the kit", () => {
    expect(pngSize(readFileSync("src/app/apple-icon.png"))).toEqual({ w: 180, h: 180 });
    expect(sha("src/app/apple-icon.png")).toBe(sha("public/brand/apple-touch-icon.png"));
  });

  it("favicon.ico is the kit's: 16 and 32 px images, and not the Next.js default", () => {
    const ico = readFileSync("src/app/favicon.ico");
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    const count = ico.readUInt16LE(4);
    const sizes = Array.from({ length: count }, (_, i) => ico[6 + i * 16] || 256).sort((a, b) => a - b);
    expect(sizes).toEqual([16, 32]);
    expect(sha("src/app/favicon.ico")).not.toBe(NEXT_DEFAULT_FAVICON_SHA256);
    expect(sha("src/app/favicon.ico")).toBe(sha("public/brand/favicon.ico"));
  });

  it("icons are wired by file convention only (no metadata.icons, so no duplicate tags)", () => {
    expect(readFileSync("src/app/layout.tsx", "utf8")).not.toMatch(/icons\s*:/);
  });

  it("the web manifest lists the 512 and 180 icons that exist", () => {
    const m = manifest();
    const icons = m.icons ?? [];
    expect(icons.map((i) => `${i.src} ${i.sizes}`).sort()).toEqual(["/apple-icon.png 180x180", "/icon.png 512x512"]);
    expect(m.name).toBe("Reroute");
    expect(m.theme_color).toBe("#101820"); // Midnight Asphalt, the design-system token
  });

  it("the create-next-app placeholder images are gone", () => {
    for (const f of ["next.svg", "vercel.svg", "file.svg", "globe.svg", "window.svg"]) expect(existsSync(`public/${f}`), f).toBe(false);
  });
});
