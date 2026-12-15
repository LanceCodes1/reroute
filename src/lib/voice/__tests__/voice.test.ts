import { describe, expect, it, vi } from "vitest";
import { DEFAULT_VOICE_CHOICE, VOICE_CHOICE_KEY, VOICE_MUTED_KEY, VOICE_OPTIONS, parseMuted, parseVoiceChoice, voiceIdFor } from "@/lib/voice/voices";
import { SPOKEN_REPLY_MAX, speakableText } from "@/lib/voice/speakable";
import { VOICE_DAILY_CAP, VOICE_GLOBAL_DAILY_CAP, VOICE_PER_MINUTE, voiceDailyCheck } from "@/lib/voice/limits";
import { voiceDisabled } from "@/lib/voice/flags";
import { ELEVENLABS_MODEL, ELEVENLABS_OUTPUT, createElevenLabsClient } from "@/lib/voice/elevenLabsClient";
import { afterServer, planSpeech } from "@/lib/voice/plan";
import { FIXED_LINES, SAFE_EXPLAIN } from "@/lib/copilot/resolveToolCall";

// Ari talks back (Phase 3, Lance Dec 13). Copilot replies only; a stand-in for ElevenLabs everywhere (no key, no live call).

describe("the voices", () => {
  it("1. Savvy, Zion, Trinity with their exact ElevenLabs ids, then Off; the default is Off", () => {
    expect(VOICE_OPTIONS.map((o) => [o.value, o.label])).toEqual([
      ["savvy", "Savvy"],
      ["zion", "Zion"],
      ["trinity", "Trinity"],
      ["off", "Off"],
    ]);
    expect(voiceIdFor("savvy")).toBe("ogwqBH5bbF03DSbNiRNN");
    expect(voiceIdFor("zion")).toBe("6OzrBCQf8cjERkYgzSg8");
    expect(voiceIdFor("trinity")).toBe("EtBr43MW0sMHh44Pdij6");
    expect(DEFAULT_VOICE_CHOICE).toBe("off");
  });

  it("2. only those keys map to an id (never a raw id, never Off)", () => {
    for (const bad of ["off", "", "Savvy", "ogwqBH5bbF03DSbNiRNN", null, undefined, 3, "../x"]) expect(voiceIdFor(bad)).toBeNull();
  });

  it("3. a saved choice is read back; anything else is Off; mute is saved as 1", () => {
    expect(VOICE_CHOICE_KEY).toBe("reroute.ariVoice.v1");
    expect(VOICE_MUTED_KEY).toBe("reroute.ariVoiceMuted.v1");
    expect(parseVoiceChoice("zion")).toBe("zion");
    expect(parseVoiceChoice("off")).toBe("off");
    for (const bad of [null, "", "SAVVY", "loud", "{}"]) expect(parseVoiceChoice(bad)).toBe("off");
    expect(parseMuted("1")).toBe(true);
    for (const v of [null, "", "0", "true"]) expect(parseMuted(v)).toBe(false);
  });
});

describe("what Ari says out loud", () => {
  it("4. a short reply is spoken as written (spaces tidied)", () => {
    expect(speakableText("  Opening Compare   for you. ")).toBe("Opening Compare for you.");
  });

  it("5. Ari never says digits: digits, $, %, spelled-out numbers → nothing is spoken", () => {
    for (const t of ["It pays 18 an hour.", "About $400 a week.", "Half of them, 50%.", "Ninety days later.", "It pays twenty dollars.", "Week ３ starts."]) {
      expect(speakableText(t), t).toBeNull();
    }
  });

  it("6. no links and nothing empty", () => {
    for (const t of ["See sunline.example.org.", "Go to https://x.test now.", "", "   ", null, 42]) expect(speakableText(t)).toBeNull();
  });

  it("7. over 200 characters: spoken up to the last full sentence that fits; none fits → nothing", () => {
    expect(SPOKEN_REPLY_MAX).toBe(200);
    const first = "I can open Compare with the programs you picked so you can see them side by side.";
    const second = "After that you can read where people who went before you ended up, and what each one pays along the way, month by month, on the chart below it.";
    const long = `${first} ${second}`;
    expect(long.length).toBeGreaterThan(200);
    expect(speakableText(long)).toBe(first);
    const oneSentence = `${"This is one very long sentence that keeps going ".repeat(5)}and never stops.`;
    expect(oneSentence.length).toBeGreaterThan(200);
    expect(speakableText(oneSentence)).toBeNull();
  });

  it("8. exactly 200 characters is kept whole", () => {
    const t = `${"a".repeat(199)}.`;
    expect(speakableText(t)).toBe(t);
  });

  it("9. every fixed Copilot line and every safe page explanation can be spoken (at most cut to a sentence)", () => {
    for (const line of Object.values(FIXED_LINES)) expect(speakableText(line), line).toBe(line);
    for (const [page, line] of Object.entries(SAFE_EXPLAIN)) expect(speakableText(line), page).not.toBeNull();
  });
});

describe("the caps and the off switch", () => {
  const now = new Date("2026-12-13T20:00:00Z"); // noon Pacific
  const today = "2026-12-13T08:00:00.000Z";

  it("10. 20 voice replies a Pacific day per person, under its own key; the burst caps are fixed", () => {
    expect(VOICE_DAILY_CAP).toBe(20);
    expect(VOICE_PER_MINUTE).toBe(8);
    expect(VOICE_GLOBAL_DAILY_CAP).toBe(600);
    expect(voiceDailyCheck({ voice: { day: today, count: 19 } }, now)).toEqual({ allowed: true, next: { day: today, count: 20 } });
    expect(voiceDailyCheck({ voice: { day: today, count: 20 } }, now).allowed).toBe(false);
  });

  it("11. another day, nothing saved, or anything garbled starts at 0; the Copilot's own count is separate", () => {
    for (const meta of [null, {}, { voice: { day: "2026-12-12T08:00:00.000Z", count: 20 } }, { voice: { day: today, count: -1 } }, { voice: { day: today, count: "5" } }, { copilot: { day: today, count: 30 } }]) {
      expect(voiceDailyCheck(meta, now)).toEqual({ allowed: true, next: { day: today, count: 1 } });
    }
  });

  it("12. VOICE_ARI_DISABLED=1 turns voice off; anything else leaves it on", () => {
    expect(voiceDisabled("1")).toBe(true);
    for (const v of [undefined, "", "0", "true", "yes"]) expect(voiceDisabled(v)).toBe(false);
  });
});

describe("the ElevenLabs client (fake fetch; never the network)", () => {
  it("13. no key → no client", () => {
    expect(createElevenLabsClient(undefined, vi.fn())).toBeNull();
    expect(createElevenLabsClient("", vi.fn())).toBeNull();
  });

  it("14. one POST to text-to-speech for the voice, the key in its header, the text and the fast model in the body", async () => {
    const audio = new Uint8Array([1, 2, 3]).buffer;
    const fetchImpl = vi.fn(async () => new Response(audio, { status: 200, headers: { "content-type": "audio/mpeg" } }));
    const client = createElevenLabsClient("test-key", fetchImpl)!;
    const signal = new AbortController().signal;
    const out = await client.speak({ text: "Opening Compare.", voiceId: "ogwqBH5bbF03DSbNiRNN", signal });
    expect(new Uint8Array(out)).toEqual(new Uint8Array([1, 2, 3]));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://api.elevenlabs.io/v1/text-to-speech/ogwqBH5bbF03DSbNiRNN?output_format=${ELEVENLABS_OUTPUT}`);
    expect(ELEVENLABS_MODEL).toBe("eleven_flash_v2_5");
    expect(ELEVENLABS_OUTPUT).toBe("mp3_44100_64");
    expect(init.method).toBe("POST");
    expect(init.signal).toBe(signal);
    const headers = new Headers(init.headers);
    expect(headers.get("xi-api-key")).toBe("test-key");
    expect(headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(init.body as string)).toEqual({ text: "Opening Compare.", model_id: "eleven_flash_v2_5" });
  });

  it("15. an error status or a non-audio answer throws; a bad voice id is never sent", async () => {
    const bad = createElevenLabsClient("k", vi.fn(async () => new Response("nope", { status: 401 })))!;
    await expect(bad.speak({ text: "Hi.", voiceId: "ogwqBH5bbF03DSbNiRNN", signal: new AbortController().signal })).rejects.toThrow();
    const json = createElevenLabsClient("k", vi.fn(async () => new Response("{}", { status: 200, headers: { "content-type": "application/json" } })))!;
    await expect(json.speak({ text: "Hi.", voiceId: "ogwqBH5bbF03DSbNiRNN", signal: new AbortController().signal })).rejects.toThrow();
    const fetchImpl = vi.fn();
    const c = createElevenLabsClient("k", fetchImpl)!;
    await expect(c.speak({ text: "Hi.", voiceId: "../../v1/user", signal: new AbortController().signal })).rejects.toThrow();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("the browser's choice", () => {
  it("16. Off, muted, switched off, or nothing speakable → say nothing; else ask the server with the chosen voice", () => {
    const text = "Opening Compare for you.";
    expect(planSpeech({ choice: "off", muted: false, enabled: true, reply: text })).toEqual({ kind: "none" });
    expect(planSpeech({ choice: "savvy", muted: true, enabled: true, reply: text })).toEqual({ kind: "none" });
    expect(planSpeech({ choice: "savvy", muted: false, enabled: false, reply: text })).toEqual({ kind: "none" });
    expect(planSpeech({ choice: "savvy", muted: false, enabled: true, reply: "It pays 18 an hour." })).toEqual({ kind: "none" });
    expect(planSpeech({ choice: "zion", muted: false, enabled: true, reply: `  ${text} ` })).toEqual({ kind: "speak", voice: "zion", text });
  });

  it("17. after the server: audio plays; no key, a failure, a cap, no network or an expired session → the browser's own voice; off or a refused text → nothing", () => {
    expect(afterServer("audio")).toBe("play");
    for (const k of ["no_key", "failed", "limit", "unavailable", "network", "signed_out"] as const) expect(afterServer(k), k).toBe("browser");
    for (const k of ["off", "bad_request"] as const) expect(afterServer(k), k).toBe("none");
  });
});
