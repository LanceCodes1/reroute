import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { StoryFrame } from "@/components/StoryPlayer";
import { STORY_HEADING, STORY_HREF, STORY_NOTE, STORY_POSTER, storyVideo } from "@/lib/storyVideo";

// a-video-embed (Lance, Dec 13): "Watch the 2-minute story" below the landing hero, click-to-play, linked from About.
const video = storyVideo("dQw4w9WgXcQ")!;

// Finds the first host element of a type in a rendered element tree (no DOM in these node tests).
function find(node: ReactNode, type: string): ReactElement<Record<string, unknown>> | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = find(n, type);
      if (hit) return hit;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  const el = node as ReactElement<Record<string, unknown>>;
  if (el.type === type) return el;
  return find(el.props.children as ReactNode, type);
}
const frame = (playing: boolean, onPlay = () => {}) => StoryFrame({ video, playing, onPlay });
const html = (playing: boolean) => renderToStaticMarkup(createElement(StoryFrame, { video, playing, onPlay: () => {} }));

describe("story player: before the click", () => {
  it("1. no iframe and nothing from YouTube in the page", () => {
    const h = html(false);
    expect(h).not.toContain("<iframe");
    expect(h).not.toMatch(/youtube|ytimg|googlevideo/i);
  });

  // Lance picked a still from the video, Dec 14: the poster was /opengraph-image (approved test change, logged in docs/logs/poster.md).
  it("2. the poster is the local still from the video, with alt text", () => {
    expect(STORY_POSTER.src).toBe("/story/poster.jpg");
    expect(STORY_POSTER.alt).toBe("A man at a Los Angeles bus stop at sunset, looking up as the bus arrives.");
    const img = /<img[^>]*>/.exec(html(false))?.[0] ?? "";
    expect(img).toContain(`alt="${STORY_POSTER.alt}"`);
    expect(img).toMatch(/src="\/story\/poster\.jpg"/);
  });

  it("2b. the poster file is a 1600x900 JPEG under 200 KB, served from public/", () => {
    const buf = readFileSync(join(process.cwd(), "public/story/poster.jpg"));
    expect(buf.length).toBeLessThan(200 * 1024);
    expect([buf[0], buf[1], buf[2]]).toEqual([0xff, 0xd8, 0xff]); // JPEG
    // Walk the JPEG markers to the frame header (SOF0-SOF15, not DHT/JPG/DAC) for its size.
    let i = 2;
    let size: [number, number] | null = null;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) break;
      const m = buf[i + 1];
      const len = buf.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        size = [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
        break;
      }
      i += 2 + len;
    }
    expect(size).toEqual([1600, 900]);
  });

  it("3. a real button, at least 44 px tall, named for the video", () => {
    const h = html(false);
    const button = /<button[^>]*>([\s\S]*?)<\/button>/.exec(h)!;
    expect(button[0]).toMatch(/type="button"/);
    expect(button[0]).toMatch(/\bh-14\b|\bmin-h-11\b/); // action-lg is 56 px (52 px md+), never under 44
    expect(button[1].replace(/<[^>]*>/g, " ")).toContain(video.title);
  });

  it("4. the visible 'Sample data — fictional programs' note sits beside it", () => {
    expect(STORY_NOTE).toBe("Sample data — fictional programs");
    for (const playing of [false, true]) expect(html(playing)).toContain(STORY_NOTE);
  });
});

describe("story player: after the click", () => {
  it("5. clicking Play loads the youtube-nocookie iframe with captions on and a title", () => {
    let playing = false;
    const button = find(frame(playing, () => (playing = true)), "button")!;
    (button.props.onClick as () => void)();
    expect(playing).toBe(true);
    const iframe = find(frame(playing), "iframe")!;
    expect(iframe).not.toBeNull();
    const src = new URL(iframe.props.src as string);
    expect(src.origin).toBe("https://www.youtube-nocookie.com");
    expect(src.searchParams.get("cc_load_policy")).toBe("1");
    expect(iframe.props.title).toBe(video.title);
    expect(find(frame(playing), "button")).toBeNull();
  });
});

describe("story spot on the pages (with a test ID set)", () => {
  beforeAll(() => vi.stubEnv("STORY_VIDEO_ID_TEST", "dQw4w9WgXcQ"));
  afterAll(() => vi.unstubAllEnvs());

  it("6. the landing has the spot right below the hero, poster first, no iframe", async () => {
    const { default: LandingPage } = await import("@/app/page");
    const h = renderToStaticMarkup(createElement(LandingPage));
    const scenes = [...h.matchAll(/data-scene="([^"]+)"/g)].map((m) => m[1]);
    expect(scenes.slice(0, 3)).toEqual(["hero", "story", "flyers"]);
    expect(scenes.filter((s) => s === "story")).toHaveLength(1);
    const spot = h.slice(h.indexOf('data-scene="story"'), h.indexOf('data-scene="flyers"'));
    expect(h).toMatch(/<section[^>]*data-scene="story"[^>]*id="story"[^>]*>/); // /#story lands here
    expect(spot).toContain(STORY_HEADING);
    expect(spot).toContain(STORY_NOTE);
    expect(h).not.toContain("<iframe");
    expect(h).not.toMatch(/youtube/i);
  });

  it("7. About links to the landing spot and no longer embeds a player", async () => {
    expect(STORY_HREF).toBe("/#story");
    const { AboutView } = await import("@/components/AboutView");
    const h = renderToStaticMarkup(createElement(AboutView));
    expect(h).toMatch(new RegExp(`<a[^>]*href="/#story"[^>]*>[\\s\\S]*?${STORY_HEADING}`));
    expect(h).not.toMatch(/<button[^>]*>[\s\S]*?Play/);
    expect(h).not.toContain("<iframe");
  });
});

// a-video-polish (Lance, Dec 14): the story spot lines up with the hero, and /#story lands with its heading under the bar.
describe("story spot: alignment and deep link", () => {
  beforeAll(() => vi.stubEnv("STORY_VIDEO_ID_TEST", "dQw4w9WgXcQ"));
  afterAll(() => vi.unstubAllEnvs());
  const content = (h: string, scene: string) => {
    const at = h.indexOf(`data-scene="${scene}"`);
    return /<div data-scene-content="[^"]*" class="([^"]*)"/.exec(h.slice(at))![1].split(" ");
  };

  it("8. the story content uses the hero's width (max-w-6xl), so the heading lines up with the hero title", async () => {
    const { default: LandingPage } = await import("@/app/page");
    const h = renderToStaticMarkup(createElement(LandingPage));
    expect(content(h, "hero")).toContain("max-w-6xl");
    expect(content(h, "story")).toContain("max-w-6xl");
    expect(content(h, "story")).toContain("mx-auto");
  });

  it("9. the player stays at most 896 px (max-w-4xl), left-aligned under the heading", async () => {
    const { default: LandingPage } = await import("@/app/page");
    const h = renderToStaticMarkup(createElement(LandingPage));
    const spot = h.slice(h.indexOf('data-scene="story"'), h.indexOf('data-scene="flyers"'));
    const wrap = /<div[^>]*class="([^"]*)"[^>]*>\s*<figure/.exec(spot)![1].split(" ");
    expect(wrap).toContain("max-w-4xl");
    expect(wrap).not.toContain("mx-auto");
  });

  it("10. /#story aims at the heading: the section's scroll margin cancels its 48 px top padding", async () => {
    const { default: LandingPage } = await import("@/app/page");
    const h = renderToStaticMarkup(createElement(LandingPage));
    const tag = /<section[^>]*data-scene="story"[^>]*>/.exec(h)![0];
    expect(tag).toMatch(/\bpy-12\b/); // 48 px
    expect(tag).toMatch(/style="scroll-margin-top:\s*-3rem"/);
  });

  it("11. the landing re-aligns /#story after hydration (StoryHashScroll, only until the visitor scrolls)", () => {
    const src = readFileSync("src/app/page.tsx", "utf8");
    expect(src).toMatch(/<StoryHashScroll id="story" \/>/);
    const comp = readFileSync("src/components/StoryHashScroll.tsx", "utf8");
    expect(comp).toMatch(/^"use client";/);
    for (const ev of ["wheel", "touchstart", "keydown", "pointerdown"]) expect(comp).toContain(`"${ev}"`);
    expect(comp).toMatch(/passive: true/);
  });
});
