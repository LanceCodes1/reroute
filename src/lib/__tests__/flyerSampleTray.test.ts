import { existsSync, readFileSync, statSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SAMPLE_FLYERS, SAMPLE_FLYER_LABEL, SAMPLE_TRAY_HEADING, sampleFlyerById } from "@/lib/flyer/sampleFlyers";
import { MAX_FLYER_BYTES } from "@/lib/flyer/flyerImage";
import { SampleFlyerTray } from "@/components/SampleFlyerTray";
import { FlyerDrop } from "@/components/FlyerDrop";
import { SEED_PROGRAMS } from "@/data/seedData";

// "Try a sample flyer" tray (Lance approved Dec 10: 6 tiles, these words, no separate off switch). Fictional flyers
// only, served from public/sample-flyers; a picked sample goes through the same photo path as any other.
const pub = (p: string) => `public${p}`;
const noop = async () => null;

describe("the sample flyers", () => {
  it("1. six flyers, unique ids, and every tile says it is a fictional sample", () => {
    expect(SAMPLE_FLYERS).toHaveLength(6);
    expect(new Set(SAMPLE_FLYERS.map((f) => f.id)).size).toBe(6);
    expect(SAMPLE_FLYER_LABEL).toBe("Sample flyer — fictional program");
    expect(SAMPLE_TRAY_HEADING).toBe("No flyer handy? Try a sample.");
  });

  it("2. each flyer and its thumbnail exist, the flyer is a JPG/PNG/WebP under the upload limit, the thumbnail is a small WebP", () => {
    for (const f of SAMPLE_FLYERS) {
      expect(f.file, f.id).toMatch(/^\/sample-flyers\/[a-z0-9-]+\.(png|jpg|webp)$/);
      expect(f.thumb, f.id).toMatch(/^\/sample-flyers\/[a-z0-9-]+-thumb\.webp$/);
      expect(existsSync(pub(f.file)), f.file).toBe(true);
      expect(existsSync(pub(f.thumb)), f.thumb).toBe(true);
      expect(statSync(pub(f.file)).size, f.file).toBeLessThan(MAX_FLYER_BYTES);
      expect(statSync(pub(f.thumb)).size, f.thumb).toBeLessThan(60 * 1024);
      expect(readFileSync(pub(f.thumb)).subarray(8, 12).toString("latin1"), f.thumb).toBe("WEBP");
    }
  });

  it("3. every flyer has a title and alt text; none is the injection test flyer; none reuses a sample program's name", () => {
    const seedNames = new Set(SEED_PROGRAMS.map((p) => p.name.toLowerCase()));
    for (const f of SAMPLE_FLYERS) {
      expect(f.title.trim().length, f.id).toBeGreaterThan(0);
      expect(f.alt, f.id).toMatch(/^Sample flyer: /);
      expect(`${f.id} ${f.file} ${f.title}`.toLowerCase()).not.toMatch(/injection|harborline/);
      expect(seedNames.has(f.title.toLowerCase()), f.title).toBe(false);
    }
  });

  it("4. covers every pay shape once: hourly, a corkboard photo, weekly stipend, milestones, a total with extras, pay not stated", () => {
    expect(SAMPLE_FLYERS.map((f) => f.shows)).toEqual(["hourly", "photo", "per_period", "milestone", "total", "not_specified"]);
  });

  // Real-world photo versions (Lance, Dec 12): three tiles now use phone-style photos of the same flyers; the clean PNGs stay.
  it("4b. Sunline (on a table), Lakeview (in a hand) and Northgate (in a window) use their photo JPEGs; the clean PNGs stay", async () => {
    const sharp = (await import("sharp")).default;
    const photos: Record<string, string> = { "sunline-solar": "sunline-solar-photo", "lakeview-forklift": "lakeview-forklift-photo", "northgate-farm": "northgate-farm-photo" };
    for (const [id, name] of Object.entries(photos)) {
      const f = sampleFlyerById(id)!;
      expect(f.file, id).toBe(`/sample-flyers/${name}.jpg`);
      expect(f.thumb, id).toBe(`/sample-flyers/${name}-thumb.webp`);
      expect(f.alt, id).toMatch(/^Sample flyer: a photo of /);
      const bytes = readFileSync(pub(f.file));
      expect([bytes[0], bytes[1], bytes[2]], f.file).toEqual([0xff, 0xd8, 0xff]); // a real JPEG, not a renamed PNG
      expect(bytes.length, f.file).toBeLessThan(400 * 1024);
      const { width = 0, height = 0 } = await sharp(bytes).metadata();
      expect(Math.max(width, height), f.file).toBeLessThanOrEqual(1600);
      expect(existsSync(pub(`/sample-flyers/${id}.png`)), `${id}.png kept`).toBe(true);
    }
  });

  it("4c. Bridgeway (held at a resource fair) and Open Door (on a lobby screen) use their photo JPEGs; the flat PNGs stay", async () => {
    const sharp = (await import("sharp")).default;
    const photos: Record<string, string> = { bridgeway: "bridgeway-photo", "open-door-service": "open-door-service-photo" };
    for (const [id, name] of Object.entries(photos)) {
      const f = sampleFlyerById(id)!;
      expect(f.file, id).toBe(`/sample-flyers/${name}.jpg`);
      expect(f.thumb, id).toBe(`/sample-flyers/${name}-thumb.webp`);
      expect(f.alt, id).toMatch(/^Sample flyer: a photo of /);
      expect(existsSync(pub(f.thumb)), f.thumb).toBe(true);
      const bytes = readFileSync(pub(f.file));
      expect([bytes[0], bytes[1], bytes[2]], f.file).toEqual([0xff, 0xd8, 0xff]); // a real JPEG, not a renamed PNG
      expect(bytes.length, f.file).toBeLessThan(400 * 1024);
      const { width = 0, height = 0 } = await sharp(bytes).metadata();
      expect(Math.max(width, height), f.file).toBeLessThanOrEqual(1600);
      expect(existsSync(pub(`/sample-flyers/${id}.png`)), `${id}.png kept`).toBe(true);
    }
  });

  it("5. sampleFlyerById finds a tray flyer and nothing else", () => {
    expect(sampleFlyerById(SAMPLE_FLYERS[0].id)).toBe(SAMPLE_FLYERS[0]);
    for (const bad of ["", "nope", "../secret", "flyer-injection"]) expect(sampleFlyerById(bad)).toBeNull();
  });
});

describe("the tray", () => {
  const html = renderToStaticMarkup(createElement(SampleFlyerTray, { onPick: () => undefined, busy: false }));

  it("6. a heading line, then one button per flyer, each named for its program and labeled as a fictional sample", () => {
    expect(html).toContain(SAMPLE_TRAY_HEADING);
    expect(html.match(/<button/g)).toHaveLength(6);
    expect(html.split(`>${SAMPLE_FLYER_LABEL}</span>`).length - 1).toBe(6); // the visible label on every tile
    for (const f of SAMPLE_FLYERS) {
      expect(html).toContain(`aria-label="Try ${f.title.replace(/&/g, "&amp;")} (${SAMPLE_FLYER_LABEL})"`);
      expect(html).toContain(`src="${f.thumb}"`);
      expect(html).toContain(`data-sample-flyer="${f.id}"`);
    }
  });

  it("7. tiles are buttons (keyboard first) and also draggable; never the amber main-button fill", () => {
    expect(html.match(/<button type="button"[^>]*draggable="true"/g)).toHaveLength(6);
    expect(html).not.toContain("bg-action");
    expect(html).toContain("border-alt-text");
  });

  it("8. while a flyer is being read the tiles say so and can't start another (aria-disabled, focus kept)", () => {
    const busy = renderToStaticMarkup(createElement(SampleFlyerTray, { onPick: () => undefined, busy: true }));
    expect(busy.match(/aria-disabled="true"/g)).toHaveLength(6);
    expect(busy).not.toMatch(/<button[^>]* disabled=""/);
  });
});

describe("where the tray shows", () => {
  it("9. FlyerDrop shows the tray only when samples is on; v1 default is unchanged", () => {
    const on = renderToStaticMarkup(createElement(FlyerDrop, { action: noop, samples: true }));
    const off = renderToStaticMarkup(createElement(FlyerDrop, { action: noop }));
    expect(on).toContain(SAMPLE_TRAY_HEADING);
    expect(off).not.toContain(SAMPLE_TRAY_HEADING);
    expect(on).toContain("data-flyer-drop-zone");
  });

  it("10. both photo pages turn it on: /flyer-drop and the navigator's Add from a flyer", () => {
    const participant = readFileSync("src/app/flyer-drop/page.tsx", "utf8");
    const navigator = readFileSync("src/app/navigator/programs/new/page.tsx", "utf8");
    expect(participant).toMatch(/<FlyerDrop[\s\S]*?\bsamples\b[\s\S]*?\/>/);
    expect(navigator).toContain("<FlyerDrop action={createProgramAction} samples />");
  });
});
