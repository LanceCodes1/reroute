import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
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

  it("2. the poster is the local share image, with alt text", () => {
    expect(STORY_POSTER.src).toBe("/opengraph-image");
    expect(STORY_POSTER.alt.trim().length).toBeGreaterThan(10);
    const img = /<img[^>]*>/.exec(html(false))?.[0] ?? "";
    expect(img).toContain(`alt="${STORY_POSTER.alt}"`);
    expect(img).toMatch(/src="\/opengraph-image/);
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
