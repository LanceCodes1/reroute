import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CREATOR_LINKS, CREATOR_PHOTO, creatorButtons } from "@/lib/creator";

// U19 "Meet the creator": links live in one config; a button shows only when its URL is set.
describe("creator config", () => {
  // Round 3 (Lance approved): test 1 gets the new exact values (Portfolio URL and photo path are now set; LinkedIn stays empty).
  it("1. has the Portfolio URL, an empty LinkedIn, and the photo path", () => {
    expect(CREATOR_LINKS).toEqual({ portfolio: "https://lance-gonzalez-portfolio.vercel.app/", linkedin: "" });
    expect(CREATOR_PHOTO).toBe("/creator/lance.jpg");
  });

  // Round 3 design fix (Lance approved Dec 9): the photo is now a 4:5 portrait, 800x1000 (was 800x800 square). Same checks, new shape.
  it("1b. the photo file exists, is under 200 KB, and is 800x1000 (4:5)", () => {
    const file = join(process.cwd(), "public", CREATOR_PHOTO);
    expect(statSync(file).size).toBeLessThan(200 * 1024);
    const b = readFileSync(file);
    expect(b[0]).toBe(0xff); // JPEG
    expect(b[1]).toBe(0xd8);
    // Read the size from the JPEG's start-of-frame marker.
    let i = 2;
    let w = 0;
    let h = 0;
    while (i < b.length) {
      if (b[i] !== 0xff) break;
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        h = b.readUInt16BE(i + 5);
        w = b.readUInt16BE(i + 7);
        break;
      }
      i += 2 + len;
    }
    expect(w).toBe(800);
    expect(h).toBe(1000);
    expect(w * 5).toBe(h * 4); // 4:5
  });

  it("1c. the Portfolio button is the exact URL and opens as a button with no LinkedIn", () => {
    expect(creatorButtons(CREATOR_LINKS)).toEqual([
      { key: "portfolio", label: "Portfolio", href: "https://lance-gonzalez-portfolio.vercel.app/" },
    ]);
  });
});

describe("creatorButtons (hide when empty)", () => {
  it("2. both empty: no buttons", () => {
    expect(creatorButtons({ portfolio: "", linkedin: "" })).toEqual([]);
  });

  it("3. only the set ones show, in order Portfolio then LinkedIn, with their URLs", () => {
    expect(creatorButtons({ portfolio: "https://example.com", linkedin: "" })).toEqual([
      { key: "portfolio", label: "Portfolio", href: "https://example.com" },
    ]);
    expect(creatorButtons({ portfolio: "", linkedin: "https://www.linkedin.com/in/example" })).toEqual([
      { key: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/example" },
    ]);
    expect(creatorButtons({ portfolio: "https://a.example", linkedin: "https://b.example" }).map((b) => b.label)).toEqual([
      "Portfolio",
      "LinkedIn",
    ]);
  });

  it("4. spaces only count as empty, and URLs are trimmed", () => {
    expect(creatorButtons({ portfolio: "   ", linkedin: " https://b.example " })).toEqual([
      { key: "linkedin", label: "LinkedIn", href: "https://b.example" },
    ]);
  });

  it("5. only http(s) links show (a typo or javascript: link is hidden, never rendered)", () => {
    expect(creatorButtons({ portfolio: "javascript:alert(1)", linkedin: "linkedin.com/in/x" })).toEqual([]);
  });
});
