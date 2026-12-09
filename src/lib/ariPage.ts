import { buildCompareHref, parsePicks } from "@/lib/comparePick";

// U39: Ask Ari's own page. Links carry the same program ids as the comparison, in order.
export const ARI_PAGE_HREF = "/ari";
export const ARI_INTRO_LINE =
  "Ari is Reroute's AI guide. Tell it your situation, and it explains the trade-offs in plain words. You decide."; // U44, Lance's words
export const ARI_ACCESS_LINE = "Signed out: a quick summary. Signed in: live answers from Ari."; // Lance's words

export const ariHref = (ids: string[]) => `${ARI_PAGE_HREF}?ids=${ids.map(encodeURIComponent).join(",")}`;
export const compareHref = buildCompareHref;

// Sign-in comes back here: the same /ari address with its ids (encoded once, as Compare's return address is).
export const ariReturnTo = (ids: string[]) => `${ARI_PAGE_HREF}?${new URLSearchParams({ ids: ids.join(",") })}`;

// No ids in the address: use 2 or 3 programs picked in this tab (active ones only), or null for the example.
export function tabPicksForAri(raw: string | null, activeIds: string[]): string[] | null {
  const picks = parsePicks(raw).filter((id) => activeIds.includes(id));
  return picks.length >= 2 ? picks : null;
}
