// Pure planning for prisma/fill-projection.ts: which columns may be written to a row in the shared database.
export type FillValue = string | number | boolean | Date | string[] | null;
export type FillRow = Record<string, FillValue>;

// Empty means "never set": null, or an empty list. 0 and "" are real values and are kept.
const isEmpty = (v: FillValue | undefined) => v === null || v === undefined || (Array.isArray(v) && v.length === 0);

// Returns only the columns that are empty in `current` and have a value in `desired`. Never overwrites.
// verificationStatus defaults to UNVERIFIED (never null), so VERIFIED is written only while the row is
// UNVERIFIED with no verifiedAt — i.e. nobody has verified it yet.
export function planFill(current: FillRow, desired: FillRow): FillRow {
  const out: FillRow = {};
  for (const [key, want] of Object.entries(desired)) {
    if (key === "verificationStatus" || key === "verifiedAt") continue;
    if (!(key in current)) continue; // only columns the row actually has
    if (isEmpty(want) || !isEmpty(current[key])) continue;
    out[key] = Array.isArray(want) ? [...want] : want;
  }
  if (
    desired.verificationStatus === "VERIFIED" &&
    desired.verifiedAt instanceof Date &&
    current.verificationStatus === "UNVERIFIED" &&
    current.verifiedAt === null
  ) {
    out.verificationStatus = "VERIFIED";
    out.verifiedAt = desired.verifiedAt;
  }
  return out;
}
