import { PICKS_STORAGE_KEY, parsePicks, serializePicks } from "@/lib/comparePick";

// This tab's compare picks, the same store the Compare bar uses (sessionStorage + its change event), so Browse and Compare
// show the same picks Ari Copilot named.
export const PICKS_EVENT = "reroute:compare-picks";

export function getTabPicks(): string[] {
  try {
    return parsePicks(window.sessionStorage.getItem(PICKS_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function setTabPicks(ids: string[]): void {
  try {
    window.sessionStorage.setItem(PICKS_STORAGE_KEY, serializePicks(ids));
  } catch {
    // Storage blocked: the page keeps its own picks; nothing else to do.
  }
  window.dispatchEvent(new Event(PICKS_EVENT));
}
