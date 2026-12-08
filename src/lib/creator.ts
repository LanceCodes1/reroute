// U19 "Meet the creator": the page's links and photo live here, in one place.
// Fill in a URL to show its button; leave it "" to hide the button. The photo is a path in /public (e.g. "/creator.jpg").
export const CREATOR_LINKS = { portfolio: "", linkedin: "" };
export const CREATOR_PHOTO = ""; // path in /public, empty for now

export type CreatorLinks = typeof CREATOR_LINKS;
export type CreatorButton = { key: keyof CreatorLinks; label: string; href: string };

const LABELS: Record<keyof CreatorLinks, string> = { portfolio: "Portfolio", linkedin: "LinkedIn" };

// Buttons to show: only links that are set and are real http(s) URLs (a typo or javascript: link is hidden).
export function creatorButtons(links: CreatorLinks): CreatorButton[] {
  return (Object.keys(LABELS) as (keyof CreatorLinks)[]).flatMap((key) => {
    const href = links[key].trim();
    return /^https?:\/\/\S+$/i.test(href) ? [{ key, label: LABELS[key], href }] : [];
  });
}
