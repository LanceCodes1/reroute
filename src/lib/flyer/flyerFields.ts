import { validateProgramInput, type ProgramErrors, type RawProgramInput } from "@/lib/validateProgramInput";

// Flyer Drop: Claude's structured answer → the existing Add program form fields. Code owns the rules: only these
// fields, anything unsure stays blank, conditions status is always Unknown, and the existing validation decides.
export const FLYER_DRAFT_BANNER = "AI draft from a flyer: check every field.";
export const FLYER_SOURCE = "Program flyer";

const TEXT_FIELDS = [
  "name", "orgName", "area", "shortDescription", "infoUrl", "duration", "payAmount", "payMaxAmount", "payMilestones", "conditionsNote",
  "hoursPerWeek", "credentialEarned", // Dec 9 (Lance)
] as const;
const LIST_FIELDS = ["payItems", "payExtras", "whatYouDo"] as const;
const PAY_TYPES = ["not_specified", "hourly", "per_period", "total", "milestone", "non_cash"];
const PAY_PERIODS = ["week", "two_weeks", "month"];

// Structured output: every field is required, with no union types (the API allows at most 16 "or null" fields; we
// had 17, and Claude refused the request). "The flyer doesn't say" is an empty string, an empty list, or
// payType "not_specified"; the mapping below reads all of those (and a stray null) as blank.
// Flyer Drop v2: the AI first says what the photo is. Code refuses anything but a program flyer (Lance's words below).
export const FLYER_KINDS = ["program_flyer", "not_a_flyer", "abusive"] as const;
export type FlyerRefusal = "not_a_flyer" | "abusive";
export const FLYER_KIND_MESSAGES: Record<FlyerRefusal, string> = {
  not_a_flyer: "That doesn't look like a program flyer. Try a clear photo of the flyer itself.",
  abusive: "We can't use that photo. Try a photo of a program flyer.",
};

export const FLYER_ANSWER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    kind: { type: "string", enum: [...FLYER_KINDS] },
    ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, { type: "string" }])),
    payType: { type: "string", enum: PAY_TYPES },
    payPeriod: { type: "string", enum: [...PAY_PERIODS, ""] },
    ...Object.fromEntries(LIST_FIELDS.map((k) => [k, { type: "array", items: { type: "string" } }])),
  },
  required: ["kind", ...TEXT_FIELDS, "payType", "payPeriod", ...LIST_FIELDS],
} as const;

export type FlyerMapResult =
  | { ok: true; values: RawProgramInput; errors: ProgramErrors }
  | { ok: false }
  | { ok: false; refused: FlyerRefusal };

const ALL_FIELDS = [
  "name", "orgName", "area", "shortDescription", "infoUrl", "duration",
  "payType", "payAmount", "payMaxAmount", "payPeriod", "payMilestones", "payItems", "payExtras",
  "conditionsStatus", "conditionsNote", "conditionsSource",
  "hoursPerWeek", "credentialEarned", "whatYouDo",
] as const;

// A printed address like "bridgeway.example.org" gets https:// (the form needs a scheme). Only text that is clearly a
// domain, with an optional path; anything else is returned as is, and the form's validation then clears it.
const BARE_DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}(?:\/[a-z0-9\-._~%/?=&#]*)?$/i;
export function withScheme(text: string): string {
  const t = text.trim();
  if (/^https?:\/\//i.test(t)) return t;
  return BARE_DOMAIN.test(t) ? `https://${t}` : t;
}

export function mapFlyerAnswer(text: string): FlyerMapResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return { ok: false };
  const a = parsed as Record<string, unknown>;
  // v2: anything but "program_flyer" is refused whole. Structured output always sends kind; an answer without it (older
  // stand-ins) falls through to the code check below (a program name or an organization must be there).
  if ("kind" in a && a.kind !== "program_flyer") return { ok: false, refused: a.kind === "abusive" ? "abusive" : "not_a_flyer" };

  // Start blank; copy only well-typed values. Unknown keys are never read.
  const values: RawProgramInput = Object.fromEntries(ALL_FIELDS.map((k) => [k, ""]));
  let used = 0;
  for (const k of TEXT_FIELDS) {
    if (typeof a[k] === "string" && a[k].trim()) {
      values[k] = a[k].trim();
      used++;
    }
  }
  for (const k of LIST_FIELDS) {
    const list = a[k];
    if (Array.isArray(list) && list.every((x) => typeof x === "string")) {
      const lines = list.map((x) => x.trim()).filter(Boolean);
      if (lines.length) {
        values[k] = lines.join("\n");
        used++;
      }
    }
  }
  values.payType = typeof a.payType === "string" && PAY_TYPES.includes(a.payType) ? a.payType : "not_specified";
  if (values.payType !== "not_specified") used++;
  if (typeof a.payPeriod === "string" && a.payPeriod.trim()) values.payPeriod = a.payPeriod.trim();
  values.conditionsStatus = "unknown"; // the navigator decides; the AI never does
  if (values.infoUrl) values.infoUrl = withScheme(values.infoUrl); // code adds the scheme, never the AI
  // Dec 9 (Lance): where the navigator learned this is the flyer itself. Set by code, never the AI; still editable.
  if (!values.conditionsSource) values.conditionsSource = FLYER_SOURCE;
  if (used === 0) return { ok: false };
  // v2 code check: a flyer names its program or the organization running it.
  if (!values.name && !values.orgName) return { ok: false, refused: "not_a_flyer" };

  // The existing validation decides: any filled value it rejects is cleared (never "fixed"), then checked again.
  let result = validateProgramInput(values);
  for (let i = 0; i < 3 && !result.ok; i++) {
    const bad = Object.keys(result.errors).filter((k) => (values[k] ?? "").trim() !== "");
    if (bad.length === 0) break;
    for (const k of bad) values[k] = "";
    result = validateProgramInput(values);
  }
  return { ok: true, values, errors: result.ok ? {} : result.errors };
}
