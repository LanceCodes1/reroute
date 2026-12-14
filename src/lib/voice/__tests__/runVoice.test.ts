import { describe, expect, it, vi } from "vitest";
import { createLimiter } from "@/lib/copilot/limits";
import { runVoice, VOICE_TIMEOUT_MS, type VoiceDeps } from "@/lib/voice/runVoice";
import type { TtsClient } from "@/lib/voice/elevenLabsClient";

// The whole server side of Ari's voice with a stand-in for ElevenLabs (no key, no network).
const NOW = new Date("2026-12-13T20:00:00Z");
const TODAY = "2026-12-13T08:00:00.000Z";
const AUDIO = new Uint8Array([7, 7, 7]).buffer;
const TEXT = "Opening Compare for you.";

function deps(over: Partial<VoiceDeps> = {}) {
  const speak = vi.fn<TtsClient["speak"]>(async () => AUDIO);
  const saveCount = vi.fn(async () => {});
  const d: VoiceDeps = {
    disabled: false,
    getUserId: async () => "user_1",
    getPrivateMetadata: async () => ({}),
    saveCount,
    limiter: createLimiter({ perMinute: 8, globalPerDay: 600 }),
    client: { speak },
    now: () => NOW,
    verifyToken: () => true, // a valid token unless a test says otherwise
    ...over,
  };
  return { d, speak: (over.client as { speak: typeof speak } | undefined)?.speak ?? speak, saveCount: (over.saveCount as typeof saveCount | undefined) ?? saveCount };
}

describe("runVoice", () => {
  it("1. off switch → 404 off, before anything else", async () => {
    const { d, speak } = deps({ disabled: true, getUserId: vi.fn() });
    expect(await runVoice(d, { text: TEXT, voice: "savvy" })).toEqual({ status: 404, body: { kind: "off" } });
    expect(d.getUserId).not.toHaveBeenCalled();
    expect(speak).not.toHaveBeenCalled();
  });

  it("2. signed out (or can't tell) → 401", async () => {
    expect((await runVoice(deps({ getUserId: async () => null }).d, { text: TEXT, voice: "savvy" })).status).toBe(401);
    expect((await runVoice(deps({ getUserId: async () => { throw new Error("x"); } }).d, { text: TEXT, voice: "savvy" })).body).toEqual({ kind: "signed_out" });
  });

  it("3. a bad body, an unknown voice, Off, or a raw id → 400, no call", async () => {
    for (const body of [null, "x", {}, { text: TEXT }, { text: TEXT, voice: "off" }, { text: TEXT, voice: "ogwqBH5bbF03DSbNiRNN" }, { text: 5, voice: "savvy" }]) {
      const { d, speak } = deps();
      expect(await runVoice(d, body), JSON.stringify(body)).toEqual({ status: 400, body: { kind: "bad_request" } });
      expect(speak).not.toHaveBeenCalled();
    }
  });

  it("3b. only Ari's own words: a missing, forged or expired token → 400, no call (reviewer HIGH, Dec 13)", async () => {
    const verifyToken = vi.fn(() => false);
    const { d, speak } = deps({ verifyToken });
    expect(await runVoice(d, { text: TEXT, voice: "savvy", token: { text: TEXT, exp: 1, sig: "x" } })).toEqual({ status: 400, body: { kind: "bad_request" } });
    expect(verifyToken).toHaveBeenCalledWith({ text: TEXT, exp: 1, sig: "x" }, TEXT, NOW);
    expect(speak).not.toHaveBeenCalled();
  });

  it("4. Ari never says digits: a text that isn't speakable exactly as sent (digits, links, over 200) → 400, no call", async () => {
    const long = `${"Short words here. ".repeat(12)}`.trim();
    for (const text of ["It pays 18 an hour.", "About twenty dollars.", "See x.example.org.", long, ""]) {
      const { d, speak } = deps();
      expect((await runVoice(d, { text, voice: "savvy" })).status, text).toBe(400);
      expect(speak).not.toHaveBeenCalled();
    }
  });

  it("5. no key (no client) → 503 no_key; nothing counted", async () => {
    const { d, saveCount } = deps({ client: null });
    expect(await runVoice(d, { text: TEXT, voice: "savvy" })).toEqual({ status: 503, body: { kind: "no_key" } });
    expect(saveCount).not.toHaveBeenCalled();
  });

  it("6. the 21st reply of the day → 429 limit daily, no call", async () => {
    const { d, speak } = deps({ getPrivateMetadata: async () => ({ voice: { day: TODAY, count: 20 } }) });
    expect(await runVoice(d, { text: TEXT, voice: "savvy" })).toEqual({ status: 429, body: { kind: "limit", reason: "daily" } });
    expect(speak).not.toHaveBeenCalled();
  });

  it("7. the 9th in a minute → 429 limit minute", async () => {
    const { d } = deps();
    for (let i = 0; i < 8; i++) expect((await runVoice(d, { text: TEXT, voice: "savvy" })).status).toBe(200);
    expect((await runVoice(d, { text: TEXT, voice: "savvy" })).body).toEqual({ kind: "limit", reason: "minute" });
  });

  it("8. fail closed: the daily count can't be read → 503 unavailable, no call", async () => {
    const { d, speak } = deps({ getPrivateMetadata: async () => { throw new Error("clerk down"); } });
    expect(await runVoice(d, { text: TEXT, voice: "savvy" })).toEqual({ status: 503, body: { kind: "unavailable" } });
    expect(speak).not.toHaveBeenCalled();
  });

  it("8b. the count is saved before ElevenLabs is called; if it can't be saved, no call (reviewer MEDIUM, Dec 13)", async () => {
    const order: string[] = [];
    const ok = deps({ saveCount: vi.fn(async () => void order.push("save")), client: { speak: vi.fn(async () => (order.push("speak"), AUDIO)) } });
    expect((await runVoice(ok.d, { text: TEXT, voice: "savvy" })).status).toBe(200);
    expect(order).toEqual(["save", "speak"]);
    const speak = vi.fn(async () => AUDIO);
    const failed = deps({ saveCount: vi.fn(async () => { throw new Error("clerk down"); }), client: { speak } });
    expect(await runVoice(failed.d, { text: TEXT, voice: "savvy" })).toEqual({ status: 503, body: { kind: "unavailable" } });
    expect(speak).not.toHaveBeenCalled();
  });

  it("9. ok → 200 audio for the chosen voice's id; the count goes up by one", async () => {
    const { d, speak, saveCount } = deps({ getPrivateMetadata: async () => ({ voice: { day: TODAY, count: 4 } }) });
    expect(await runVoice(d, { text: `  ${TEXT}  `, voice: "trinity" })).toEqual({ status: 200, body: { kind: "audio", audio: AUDIO } });
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0]).toMatchObject({ text: TEXT, voiceId: "EtBr43MW0sMHh44Pdij6" });
    expect(saveCount).toHaveBeenCalledWith("user_1", { day: TODAY, count: 5 });
  });

  it("10. the call throws or takes longer than the limit → 502 failed (the browser speaks instead)", async () => {
    expect(VOICE_TIMEOUT_MS).toBe(5_000);
    const throws = deps({ client: { speak: async () => { throw new Error("boom"); } } });
    expect(await runVoice(throws.d, { text: TEXT, voice: "savvy" })).toEqual({ status: 502, body: { kind: "failed" } });
    vi.useFakeTimers();
    try {
      const slow = deps({ client: { speak: () => new Promise<ArrayBuffer>(() => {}) } });
      const pending = runVoice(slow.d, { text: TEXT, voice: "savvy" });
      await vi.advanceTimersByTimeAsync(VOICE_TIMEOUT_MS + 1);
      expect(await pending).toEqual({ status: 502, body: { kind: "failed" } });
    } finally {
      vi.useRealTimers();
    }
  });
});
