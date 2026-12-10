import { describe, expect, it, vi } from "vitest";
import { validateProgramInput } from "@/lib/validateProgramInput";
import { PROGRAM_FIELDS, formDataToRaw, programToFormValues } from "@/lib/programFormValues";
import { createProgram, updateProgram, type ProgramDeps } from "@/lib/programActions";
import { SEED_PROGRAMS } from "@/data/seedData";
import type { Program } from "@/generated/prisma/client";

// Lance, Dec 9 (Flyer Drop live-check gaps): three optional fields on the Add/Edit program form, saved to existing
// columns (hoursPerWeek, credentialEarned, whatYouDo). No schema change. Wage after, growth, first pay day, path type
// and requirement tags stay off the form.
const BASE = { name: "Test Program", orgName: "Test Org", payType: "not_specified" };
const ok = (raw: Record<string, string>) => {
  const v = validateProgramInput({ ...BASE, ...raw });
  if (!v.ok) throw new Error(JSON.stringify(v.errors));
  return v.data;
};
const errs = (raw: Record<string, string>) => {
  const v = validateProgramInput({ ...BASE, ...raw });
  if (v.ok) throw new Error("expected errors");
  return v.errors;
};

describe("the three new optional fields", () => {
  it("1. blank stays blank: null, null and no bullets (the same as a program saved before these fields existed)", () => {
    const d = ok({});
    expect(d.hoursPerWeek).toBeNull();
    expect(d.credentialEarned).toBeNull();
    expect(d.whatYouDo).toEqual([]);
  });

  it("2. Hours per week: a whole number from 1 to 80", () => {
    expect(ok({ hoursPerWeek: "30" }).hoursPerWeek).toBe(30);
    expect(ok({ hoursPerWeek: " 1 " }).hoursPerWeek).toBe(1);
    expect(ok({ hoursPerWeek: "80" }).hoursPerWeek).toBe(80);
    for (const bad of ["0", "81", "30.5", "thirty", "-3", "1e2"]) {
      expect(errs({ hoursPerWeek: bad }).hoursPerWeek, bad).toBe("Enter whole hours a week, from 1 to 80.");
    }
  });

  it("3. Credential earned: short text, trimmed, 120 characters at most", () => {
    expect(ok({ credentialEarned: "  Class A CDL " }).credentialEarned).toBe("Class A CDL");
    expect(errs({ credentialEarned: "x".repeat(121) }).credentialEarned).toBe("Credential earned must be 120 characters or fewer.");
  });

  it("4. What you do: one short bullet per line, up to 5, 80 characters each", () => {
    expect(ok({ whatYouDo: "Case notes\n\n  Outreach  \n" }).whatYouDo).toEqual(["Case notes", "Outreach"]);
    expect(errs({ whatYouDo: "a\nb\nc\nd\ne\nf" }).whatYouDo).toBe("List at most 5 things, one per line.");
    expect(errs({ whatYouDo: "x".repeat(81) }).whatYouDo).toBe("Each line must be 80 characters or fewer.");
  });

  it("5. the form sends them, and the edit form loads them back, so saving an edit never wipes them", () => {
    expect(PROGRAM_FIELDS).toEqual(expect.arrayContaining(["hoursPerWeek", "credentialEarned", "whatYouDo"]));
    const fd = new FormData();
    fd.set("hoursPerWeek", "40");
    fd.set("credentialEarned", "Solar installer certificate");
    fd.set("whatYouDo", "Installs\nSafety");
    expect(formDataToRaw(fd)).toMatchObject({ hoursPerWeek: "40", credentialEarned: "Solar installer certificate", whatYouDo: "Installs\nSafety" });

    // Every seeded program survives an unchanged edit with the same three values (Path Builder's hours unchanged).
    for (const seed of SEED_PROGRAMS as unknown as Program[]) {
      const row = { ...seed, payItems: seed.payItems ?? [], payExtras: seed.payExtras ?? [], whatYouDo: seed.whatYouDo ?? [] } as Program;
      const v = validateProgramInput(programToFormValues(row));
      expect(v.ok, seed.id).toBe(true);
      if (!v.ok) continue;
      expect(v.data.hoursPerWeek, seed.id).toBe(row.hoursPerWeek ?? null);
      expect(v.data.credentialEarned, seed.id).toBe(row.credentialEarned ?? null);
      expect(v.data.whatYouDo, seed.id).toEqual(row.whatYouDo ?? []);
    }
  });

  it("6. create and update save them through the existing path", async () => {
    const create = vi.fn<ProgramDeps["db"]["create"]>(async () => ({ id: "p1" }));
    const update = vi.fn<ProgramDeps["db"]["update"]>(async () => ({}));
    const deps: ProgramDeps = { getMetadata: async () => ({ role: "navigator" }), db: { create, update, exists: async () => true } };
    const raw = { ...BASE, hoursPerWeek: "30", credentialEarned: "AWS D1.1 welding certification", whatYouDo: "Weld\nGrind" };
    await createProgram(deps, raw);
    expect(create.mock.calls[0][0]).toMatchObject({ hoursPerWeek: 30, credentialEarned: "AWS D1.1 welding certification", whatYouDo: ["Weld", "Grind"] });
    await updateProgram(deps, "p1", raw);
    expect(update.mock.calls[0][1]).toMatchObject({ hoursPerWeek: 30 });
  });

  it("7. still off the form: wage after, growth, first pay day, path type, requirement tags (and the other projection inputs)", () => {
    for (const k of ["wageAfterLowCents", "wageAfterHighCents", "hoursAfterPerWeek", "yearlyGrowthBps", "firstPayAfterDays", "pathType", "requirementTags", "rules", "durationDays", "totalHours", "format"]) {
      expect(PROGRAM_FIELDS as readonly string[], k).not.toContain(k);
      expect(Object.keys(ok({})), k).not.toContain(k);
    }
  });
});
