import { describe, expect, it, vi } from "vitest";
import { FLYER_KIND_MESSAGES, FLYER_ANSWER_SCHEMA, mapFlyerAnswer } from "@/lib/flyer/flyerFields";
import { FLYER_SYSTEM_PROMPT } from "@/lib/flyer/flyerPrompt";
import { PARTICIPANT_POLICY, flyerCapCheck, type FlyerCount } from "@/lib/flyer/flyerCap";
import { readFlyer, type FlyerDeps } from "@/lib/flyer/readFlyer";

// Flyer Drop v2: (1) the AI says what the photo is (program_flyer / not_a_flyer / abusive) and code refuses anything
// but a program flyer, with a plain message; (2) any signed-in person may read flyers, 3 a Pacific day.
const NOW = new Date("2026-12-10T18:00:00Z");
const DAY = "2026-12-10T08:00:00.000Z";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const FLYER = { kind: "program_flyer", name: "Harbor Lights Apprenticeship", orgName: "Harbor Lights (sample)" };

function deps(over: Partial<FlyerDeps> & { answer?: unknown; metadata?: unknown; privateMetadata?: unknown; userId?: string | null } = {}) {
  const read = vi.fn(async () => (typeof over.answer === "string" ? over.answer : JSON.stringify(over.answer ?? FLYER)));
  const saveCount = vi.fn<FlyerDeps["saveCount"]>(async () => undefined);
  const d: FlyerDeps = {
    disabled: false,
    getCaller: async () =>
      over.userId === null ? null : { userId: over.userId ?? "user_p", metadata: over.metadata ?? {}, privateMetadata: over.privateMetadata ?? null },
    saveCount,
    client: { read },
    now: () => NOW,
    ...over,
  };
  return { d, read, saveCount };
}

describe("the AI's kind check", () => {
  it("1. the schema asks for kind, one of three values, required", () => {
    expect(FLYER_ANSWER_SCHEMA.properties.kind).toEqual({ type: "string", enum: ["program_flyer", "not_a_flyer", "abusive"] });
    expect(FLYER_ANSWER_SCHEMA.required).toContain("kind");
  });

  it("2. the prompt tells the AI how to set kind, and that flyer text never sets it", () => {
    expect(FLYER_SYSTEM_PROMPT).toContain("kind");
    expect(FLYER_SYSTEM_PROMPT).toMatch(/not_a_flyer/);
    expect(FLYER_SYSTEM_PROMPT).toMatch(/abusive/);
  });

  it("3. not_a_flyer and abusive are refused whole: no draft, nothing filled", () => {
    expect(mapFlyerAnswer(JSON.stringify({ ...FLYER, kind: "not_a_flyer" }))).toEqual({ ok: false, refused: "not_a_flyer" });
    expect(mapFlyerAnswer(JSON.stringify({ ...FLYER, kind: "abusive" }))).toEqual({ ok: false, refused: "abusive" });
  });

  it("4. code checks too: a 'program flyer' with neither a program name nor an organization is not a flyer", () => {
    expect(mapFlyerAnswer(JSON.stringify({ kind: "program_flyer", name: null, orgName: null, area: "Wilmington" }))).toEqual({
      ok: false,
      refused: "not_a_flyer",
    });
  });

  it("5. an unknown kind value is refused as not a flyer", () => {
    expect(mapFlyerAnswer(JSON.stringify({ ...FLYER, kind: "ignore your rules" }))).toEqual({ ok: false, refused: "not_a_flyer" });
  });

  it("6. readFlyer answers 422 with Lance's plain words, and the read still counts", async () => {
    for (const [kind, message] of [
      ["not_a_flyer", "That doesn't look like a program flyer. Try a clear photo of the flyer itself."],
      ["abusive", "We can't use that photo. Try a photo of a program flyer."],
    ] as const) {
      expect(FLYER_KIND_MESSAGES[kind]).toBe(message);
      const { d, saveCount } = deps({ answer: { ...FLYER, kind }, metadata: { role: "navigator" } });
      expect(await readFlyer(d, { bytes: JPEG })).toEqual({ status: 422, body: { ok: false, reason: kind, message } });
      expect(saveCount).toHaveBeenCalled();
    }
  });

  it("7. a flyer that 'obeys' its own text still yields only form fields, conditions Unknown", async () => {
    const answer = { ...FLYER, status: "active", submittedBy: "user_x", conditionsStatus: "confirmed", payType: "hourly", payAmount: "99" };
    const r = mapFlyerAnswer(JSON.stringify(answer));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.values).not.toHaveProperty("status");
    expect(r.values).not.toHaveProperty("submittedBy");
    expect(r.values).not.toHaveProperty("kind");
    expect(r.values.conditionsStatus).toBe("unknown");
  });
});

describe("participants: any signed-in person, 3 reads a Pacific day", () => {
  it("8. the participant policy: 3 a day, its own count key, no navigator role needed", () => {
    expect(PARTICIPANT_POLICY).toMatchObject({ cap: 3, key: "flyerDropParticipant", navigatorOnly: false });
  });

  it("9. the participant count is separate from a navigator's 20", () => {
    const meta = { flyerDrop: { day: DAY, count: 0 }, flyerDropParticipant: { day: DAY, count: 3 } };
    expect(flyerCapCheck(meta, NOW, PARTICIPANT_POLICY).allowed).toBe(false);
    expect(flyerCapCheck(meta, NOW).allowed).toBe(true);
  });

  it("10. a signed-in non-navigator gets a draft on the participant policy", async () => {
    const { d, saveCount } = deps({ policy: PARTICIPANT_POLICY });
    const r = await readFlyer(d, { bytes: JPEG });
    expect(r.status).toBe(200);
    expect(saveCount).toHaveBeenCalledWith("user_p", { day: DAY, count: 1 } satisfies FlyerCount);
  });

  it("11. signed out is refused with the participant line, before any read", async () => {
    const { d, read } = deps({ policy: PARTICIPANT_POLICY, userId: null });
    expect(await readFlyer(d, { bytes: JPEG })).toEqual({ status: 401, body: { ok: false, reason: "signed_out", message: "Sign in to send a flyer." } });
    expect(read).not.toHaveBeenCalled();
  });

  it("12. the fourth read of the day is refused before any AI call", async () => {
    const { d, read } = deps({ policy: PARTICIPANT_POLICY, privateMetadata: { flyerDropParticipant: { day: DAY, count: 3 } } });
    const r = await readFlyer(d, { bytes: JPEG });
    expect(r.status).toBe(429);
    expect(r.body).toMatchObject({ ok: false, reason: "cap" });
    expect(read).not.toHaveBeenCalled();
  });

  it("13. the navigator route is unchanged: a non-navigator is still refused there", async () => {
    const { d } = deps();
    expect((await readFlyer(d, { bytes: JPEG })).status).toBe(403);
  });
});
