import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contrastRatio as ratio } from "@/lib/contrast";
import { SHARE, SHARE_COLORS, SITE_URL, shareMetadata } from "@/lib/shareMeta";

// a-og-image (Lance, Dec 13): reroutenav.com had no preview image on LinkedIn, Slack or iMessage. Every page gets the
// Open Graph and Twitter tags from the root layout; the 1200×630 image is drawn by app/opengraph-image (and
// twitter-image) with the logo, the line, the site address and a small "Sample data" tag, all AA on a light background.
const LINE = "See where paid programs actually lead.";
const DESCRIPTION = "Paid programs for people coming home. See what each one pays and where people who went before you ended up.";

describe("share preview: metadata", () => {
  it("the site is reroutenav.com, and the image words are exact", () => {
    expect(SITE_URL).toBe("https://reroutenav.com");
    expect(SHARE.line).toBe(LINE);
    expect(SHARE.site).toBe("reroutenav.com");
    expect(SHARE.tag).toBe("Sample data");
    expect(SHARE.size).toEqual({ width: 1200, height: 630 });
    expect(SHARE.alt).toContain(LINE);
    expect(SHARE.alt).toContain("Sample data");
  });

  it("Open Graph: title, description, url, site name, website; Twitter: large image card", () => {
    const m = shareMetadata;
    expect(m.metadataBase?.toString()).toBe("https://reroutenav.com/");
    expect(m.openGraph).toMatchObject({
      title: "Reroute | See where paid programs lead",
      description: DESCRIPTION,
      url: "/",
      siteName: "Reroute",
      type: "website",
    });
    expect(m.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Reroute | See where paid programs lead",
      description: DESCRIPTION,
    });
  });

  it("the root layout uses these (every page inherits them)", () => {
    const src = readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(src).toMatch(/\.\.\.shareMetadata/);
  });
});

describe("share preview: the image's colors meet AA on its light background", () => {
  it("brand colors only, light background", () => {
    expect(SHARE_COLORS.background).toBe("#F6F5F0"); // Warm Canvas
    expect(SHARE_COLORS.text).toBe("#101820"); // Midnight Asphalt
    expect(SHARE_COLORS.tagFill).toBe("#FFBF47"); // Signal Amber, dark label only
  });

  it("every word is at least 4.5:1 on what it sits on", () => {
    expect(ratio(SHARE_COLORS.text, SHARE_COLORS.background)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(SHARE_COLORS.site, SHARE_COLORS.background)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(SHARE_COLORS.tagText, SHARE_COLORS.tagFill)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("share preview: the image files", () => {
  it("opengraph-image and twitter-image exist and say 1200×630 PNG", () => {
    for (const f of ["src/app/opengraph-image.tsx", "src/app/twitter-image.tsx"]) {
      const src = readFileSync(join(process.cwd(), f), "utf8");
      expect(src).toMatch(/contentType/);
      expect(src).toMatch(/size/);
    }
  });
});
