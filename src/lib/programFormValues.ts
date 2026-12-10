import type { Program } from "@/generated/prisma/client";
import type { RawProgramInput } from "@/lib/validateProgramInput";

export const PROGRAM_FIELDS = [
  "name", "orgName", "area", "shortDescription", "infoUrl", "duration",
  "payType", "payAmount", "payMaxAmount", "payPeriod", "payMilestones", "payItems", "payExtras",
  "conditionsStatus", "conditionsNote", "conditionsSource",
  "hoursPerWeek", "credentialEarned", "whatYouDo", // Dec 9 (Lance): optional, existing columns
] as const;

export function formDataToRaw(formData: FormData): RawProgramInput {
  const raw: RawProgramInput = {};
  for (const key of PROGRAM_FIELDS) raw[key] = String(formData.get(key) ?? "");
  return raw;
}

const dollars = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(2));

// Database row → the text the edit form shows (cents become dollars).
export function programToFormValues(p: Program): RawProgramInput {
  return {
    name: p.name,
    orgName: p.orgName,
    area: p.area ?? "",
    shortDescription: p.shortDescription ?? "",
    infoUrl: p.infoUrl ?? "",
    duration: p.duration ?? "",
    payType: p.payType,
    payAmount: dollars(p.payAmountCents),
    payMaxAmount: dollars(p.payMaxAmountCents),
    payPeriod: p.payPeriod ?? "",
    payMilestones: p.payMilestones === null ? "" : String(p.payMilestones),
    payItems: p.payItems.join("\n"),
    payExtras: p.payExtras.join("\n"),
    conditionsStatus: p.conditionsStatus,
    conditionsNote: p.conditionsNote ?? "",
    conditionsSource: p.conditionsSource ?? "",
    // Loaded back so saving an edit keeps them (Path Builder reads hoursPerWeek).
    hoursPerWeek: p.hoursPerWeek === null ? "" : String(p.hoursPerWeek),
    credentialEarned: p.credentialEarned ?? "",
    whatYouDo: p.whatYouDo.join("\n"),
  };
}
