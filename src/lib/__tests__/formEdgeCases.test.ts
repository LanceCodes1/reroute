import { beforeEach, describe, expect, it, vi } from "vitest";
import { validateProgramInput } from "@/lib/validateProgramInput";
import { cleanNote } from "@/lib/ari/prompt";

// U42: what people really type. Add Program runs as a navigator against stand-ins (Clerk, Prisma), so nothing is written.
const state = vi.hoisted(() => ({ writes: [] as unknown[] }));

vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: "user_stand_in" }),
  currentUser: async () => ({ publicMetadata: { role: "navigator" } }),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    program: {
      create: async (args: unknown) => {
        state.writes.push(args);
        return { id: "stand-in" };
      },
      count: async () => 1,
      update: async () => ({}),
    },
  },
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error("redirect"), { url });
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

import { createProgramAction } from "@/app/navigator/actions";

const REAL_TEXT = ["Jean-Luc's Café — Crew", "O'Neil & Sons Re-entry Works", "Peña Solar ☀️ Crew", "Bus 🚌 Ride-along"];

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ orgName: "Sample Org", payType: "not_specified", ...fields })) fd.append(k, v);
  return fd;
}

beforeEach(() => {
  state.writes = [];
});

describe("Add Program: real names save as typed", () => {
  it.each(REAL_TEXT)("%s", async (name) => {
    const v = validateProgramInput({ name, orgName: name, payType: "not_specified" });
    expect(v.ok && v.data.name).toBe(name);
    await expect(createProgramAction(null, form({ name }))).rejects.toMatchObject({ url: "/navigator?saved=created" });
    expect(state.writes).toHaveLength(1);
  });
});

describe("Add Program: a refused save says why and keeps what was typed", () => {
  it("only spaces: 'is required', nothing written, the typed fields come back", async () => {
    const out = await createProgramAction(null, form({ name: "     ", area: "Peña Heights", shortDescription: "Learn & earn 🚌" }));
    expect(out?.errors.name).toBe("Program name is required.");
    expect(out?.values).toMatchObject({ name: "     ", area: "Peña Heights", shortDescription: "Learn & earn 🚌" });
    expect(state.writes).toHaveLength(0);
  });

  it("very long text: a limit message, nothing written, the long text comes back whole", async () => {
    const long = "Jean-Luc's ".repeat(60);
    const out = await createProgramAction(null, form({ name: "Sample", shortDescription: long }));
    expect(out?.errors.shortDescription).toBe("Description must be 500 characters or fewer.");
    expect(out?.values?.shortDescription).toBe(long);
    expect(state.writes).toHaveLength(0);
  });
});

describe("Ari's note (read only: the cleaning lives in src/lib/ari)", () => {
  it("keeps hyphens, apostrophes, accents and emoji", () => {
    for (const t of REAL_TEXT) expect(cleanNote(t)).toBe(t);
  });

  it("only spaces is no note at all", () => {
    expect(cleanNote("     ")).toBeNull();
  });

  it("very long text is capped at 300", () => {
    expect(cleanNote("a".repeat(1000))).toHaveLength(300);
  });
});
