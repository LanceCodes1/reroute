import { describe, expect, it } from "vitest";
import { STORY_HREF, STORY_VIDEO_ID, STORY_VIDEO_TITLE, storyVideo } from "@/lib/storyVideo";

// Round 3: the story video. Empty ID = nothing shows anywhere (the shipped ID is set since Dec 14).
describe("storyVideo", () => {
  // Changed Dec 14, 2026 (a-video-embed, Lance): the final unlisted video is out, so the shipped ID is set (was "").
  it("1. the shipped ID is Lance's final story video", () => {
    expect(STORY_VIDEO_ID).toBe("Osgujl7vqyY");
  });

  it("2. empty or not-11-character IDs give null", () => {
    for (const id of ["", "   ", "abc", "abcdefghij", "abcdefghijkl"]) expect(storyVideo(id), JSON.stringify(id)).toBeNull();
  });

  it("3. IDs with characters outside a YouTube ID give null (nothing odd reaches the URL)", () => {
    expect(storyVideo("abc/def?ghi")).toBeNull();
    expect(storyVideo("abc def ghi")).toBeNull();
  });

  it("4. an 11-character ID gives the nocookie embed with captions on and no related videos", () => {
    const v = storyVideo("dQw4w9WgXcQ");
    expect(v).not.toBeNull();
    const url = new URL(v!.embedUrl);
    expect(url.origin).toBe("https://www.youtube-nocookie.com");
    expect(url.pathname).toBe("/embed/dQw4w9WgXcQ");
    expect(Object.fromEntries(url.searchParams)).toEqual({ autoplay: "1", cc_load_policy: "1", cc_lang_pref: "en", rel: "0" });
  });

  // Changed Dec 13, 2026 (a-video-embed, Lance): the player moved to the landing, so the href is /#story (was /about#story).
  it("5. href and title are fixed", () => {
    expect(STORY_HREF).toBe("/#story");
    expect(STORY_VIDEO_TITLE).toBe("Reroute: See where it leads");
    const v = storyVideo("dQw4w9WgXcQ");
    expect(v?.href).toBe("/#story");
    expect(v?.title).toBe("Reroute: See where it leads");
  });
});
