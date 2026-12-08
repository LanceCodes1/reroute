export const MAX_PICKS = 3;

// Pure: toggles one id in the picked list, keeping pick order; adding past the max is ignored.
export function togglePick(selected: string[], id: string, max: number = MAX_PICKS): string[] {
  if (selected.includes(id)) return selected.filter((picked) => picked !== id);
  if (selected.length >= max) return [...selected]; // full: ignore the new pick
  return [...selected, id]; // new array, never an in-place push
}

// Pure: the /compare URL for the picked ids, in pick order, each id encoded.
export function buildCompareHref(ids: string[]): string {
  return `/compare?ids=${ids.map(encodeURIComponent).join(",")}`;
}

// Shared picks (U36): the Programs page and a program page keep the same picks in this browser tab only.
export const PICKS_STORAGE_KEY = "reroute.comparePicks.v1";

export function serializePicks(ids: string[]): string {
  return JSON.stringify(ids);
}

// Pure: anything unexpected means no picks; keeps non-empty strings in order, no repeats, at most MAX_PICKS.
export function parsePicks(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: string[] = [];
    for (const v of parsed) {
      if (typeof v === "string" && v !== "" && !out.includes(v)) out.push(v);
      if (out.length === MAX_PICKS) break;
    }
    return out;
  } catch {
    return [];
  }
}
