export interface ParsedCompareIds {
  ids: string[]; // trimmed, deduped, in URL order, at most 3
  extraCount: number; // distinct ids beyond the cap of 3
}

const MAX_IDS = 3;

// Pure: turns the raw ?ids value into a clean, capped id list. No database.
export function parseCompareIds(raw: string | string[] | undefined): ParsedCompareIds {
  // A repeated key arrives as an array; join it so one comma split handles both shapes.
  const text = Array.isArray(raw) ? raw.join(",") : (raw ?? "");

  // Trim, drop blanks, and dedupe with the first occurrence winning; Set keeps insertion order.
  const distinct = [...new Set(text.split(",").map((id) => id.trim()).filter(Boolean))];

  // The cap comes after the dedupe, so a repeated id never counts as an extra.
  return { ids: distinct.slice(0, MAX_IDS), extraCount: Math.max(0, distinct.length - MAX_IDS) };
}
