import type { Program } from "@/generated/prisma/client";

// U33: program details Ari may connect to the person (read-only facts). Labels have no digits, so a label can
// never add a number Ari isn't allowed to write; numbers inside rules and bullets stay outside allowedNumbers.
export const REQUIREMENT_LABELS: Record<Program["requirementTags"][number], string> = {
  GED: "GED or high school diploma",
  DRIVERS_LICENSE: "Driver's license",
  OWN_CAR: "Own car",
  BACKGROUND_CHECK: "Background check",
  TB_TEST: "TB test",
  LIFT_50: "Able to lift heavy loads",
  NIGHTS_WEEKENDS: "Nights and weekends",
  EXPERIENCE_1Y: "A year of work experience",
  COUNTY_RESIDENT: "County resident",
  GROUP_ELIGIBILITY: "Must be in an eligible group",
  REFERRAL_REQUIRED: "Referral required",
  ID_DOCUMENTS: "ID documents",
};

const FORMAT_LABELS: Record<NonNullable<Program["format"]>, string> = {
  IN_PERSON: "In person",
  ONLINE: "Online",
  HYBRID: "Hybrid (in person and online)",
};

// What Ari sees for an empty detail: unknown, never guessed.
export const NOT_LISTED_DETAIL = "not listed";

export interface ProgramDetails {
  requirements: string[];
  format: string | null;
  whatYouDo: string[];
  rules: string | null;
  credentialEarned?: string; // U33: absent when not listed
}

// Blank bullets and rules count as not listed.
export function toProgramDetails(
  row: Pick<Program, "requirementTags" | "format" | "whatYouDo" | "rules"> & Partial<Pick<Program, "credentialEarned">>,
): ProgramDetails {
  const credential = row.credentialEarned?.trim();
  return {
    requirements: row.requirementTags.map((t) => REQUIREMENT_LABELS[t]),
    format: row.format ? FORMAT_LABELS[row.format] : null,
    whatYouDo: row.whatYouDo.map((b) => b.trim()).filter((b) => b !== ""),
    rules: row.rules?.trim() || null,
    ...(credential ? { credentialEarned: credential } : {}),
  };
}
