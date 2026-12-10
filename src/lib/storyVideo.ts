// Round 3: the story video. Paste the YouTube ID below to turn it on everywhere; leave it "" and no card, section or link shows.
export const STORY_VIDEO_ID = "";
export const STORY_VIDEO_TITLE = "Reroute: See where it leads";
export const STORY_HREF = "/about#story";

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
