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
