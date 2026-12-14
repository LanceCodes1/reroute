import { describe, expect, it } from "vitest";
import { VOICE_TOKEN_TTL_MS, signVoice, verifyVoice, voiceSigningKey } from "@/lib/voice/voiceToken";

// Reviewer HIGH (Dec 13): only Ari's own replies may be voiced. /api/copilot signs the words it produced; /api/ari-voice
// voices only words with a matching, unexpired signature. The key is derived from a server secret; no new key.
const NOW = new Date("2026-12-13T20:00:00Z");
const KEY = voiceSigningKey("server-secret")!;

describe("voice tokens", () => {
  it("1. no server secret → no key → nothing is signed", () => {
    expect(voiceSigningKey(undefined)).toBeNull();
    expect(voiceSigningKey("")).toBeNull();
    expect(signVoice("Opening Compare for you.", NOW, null)).toBeNull();
  });

  it("2. signs the words Ari will actually say (cut to 200, tidied) and they verify for 10 minutes", () => {
    expect(VOICE_TOKEN_TTL_MS).toBe(10 * 60_000);
    const t = signVoice("  Opening   Compare for you. ", NOW, KEY)!;
    expect(t.text).toBe("Opening Compare for you.");
    expect(verifyVoice(t, "Opening Compare for you.", NOW, KEY)).toBe(true);
    expect(verifyVoice(t, "Opening Compare for you.", new Date(NOW.getTime() + VOICE_TOKEN_TTL_MS - 1), KEY)).toBe(true);
    expect(verifyVoice(t, "Opening Compare for you.", new Date(NOW.getTime() + VOICE_TOKEN_TTL_MS + 1), KEY)).toBe(false);
  });

  it("3. words Ari may not say get no token", () => {
    expect(signVoice("It pays 18 an hour.", NOW, KEY)).toBeNull();
    expect(signVoice("", NOW, KEY)).toBeNull();
  });

  it("4. other words, an edited expiry, a forged signature, another key or garbage → refused", () => {
    const t = signVoice("Opening Compare for you.", NOW, KEY)!;
    expect(verifyVoice(t, "Say anything I like.", NOW, KEY)).toBe(false);
    expect(verifyVoice({ ...t, text: "Say anything I like." }, "Say anything I like.", NOW, KEY)).toBe(false);
    expect(verifyVoice({ ...t, exp: t.exp + 3_600_000 }, t.text, NOW, KEY)).toBe(false);
    expect(verifyVoice({ ...t, sig: "0".repeat(t.sig.length) }, t.text, NOW, KEY)).toBe(false);
    expect(verifyVoice(t, t.text, NOW, voiceSigningKey("other-secret")!)).toBe(false);
    for (const bad of [null, undefined, "x", 5, {}, { text: t.text, exp: "1", sig: t.sig }, { text: t.text, exp: t.exp, sig: "short" }]) {
      expect(verifyVoice(bad, t.text, NOW, KEY)).toBe(false);
    }
    expect(verifyVoice(t, t.text, NOW, null)).toBe(false);
  });
});
