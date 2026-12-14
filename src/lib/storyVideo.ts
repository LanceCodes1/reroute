// Round 3: the story video. The ONE place for its ID: paste the unlisted YouTube ID below to turn it on everywhere;
// leave it "" (placeholder) and no spot, section or link shows.
export const STORY_VIDEO_ID = "Osgujl7vqyY";
export const STORY_VIDEO_TITLE = "Reroute: See where it leads";
// a-video-embed (Lance, Dec 13): the player sits right below the landing hero; About, the bar and the sidebar link to it.
export const STORY_HREF = "/#story";
export const STORY_HEADING = "Watch the 2-minute story";
export const STORY_NOTE = "Sample data — fictional programs";
// Poster: a still from the video (Lance, Dec 14), served locally, so no YouTube request before Play. 1600x900 JPEG, under 200 KB.
export const STORY_POSTER = { src: "/story/poster.jpg", alt: "A man at a Los Angeles bus stop at sunset, looking up as the bus arrives." } as const;

export type StoryVideo = { id: string; embedUrl: string; title: string; href: string };

// A YouTube ID is exactly 11 letters, digits, "-" or "_"; anything else is treated as "no video".
export function storyVideo(id: string): StoryVideo | null {
  const clean = id.trim();
  if (!/^[A-Za-z0-9_-]{11}$/.test(clean)) return null;
  // nocookie host; captions on in English; no related videos; autoplay only runs after the visitor's click (iframe is added then).
  const embedUrl = `https://www.youtube-nocookie.com/embed/${clean}?autoplay=1&cc_load_policy=1&cc_lang_pref=en&rel=0`;
  return { id: clean, embedUrl, title: STORY_VIDEO_TITLE, href: STORY_HREF };
}

// What the pages use. STORY_VIDEO_ID_TEST is a test-only stand-in (never set on Vercel), read here and only when the ID is empty.
export function currentStoryVideo(): StoryVideo | null {
  return storyVideo(STORY_VIDEO_ID || process.env.STORY_VIDEO_ID_TEST || "");
}
