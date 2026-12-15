import { describe, expect, it } from "vitest";
import {
  BLOCKED_LINE,
  LISTEN_WAIT_MS,
  SETTLE_MS,
  afterBrowser,
  afterPlay,
  playbackGate,
  preferSpeaker,
  tapKind,
  unlocksSound,
} from "@/lib/voice/playback";

// a-ios-voice (Lance, Dec 14): Ari's voice was silent on an iPhone. The decisions, as pure rules; the shared player
// (sharedPlayer.ts) and the hook only carry them out.

// A tiny stand-in for a DOM element: `closest` answers from a list of selectors the element sits inside.
const el = (inside: string[], tag = "button") => ({
  tagName: tag.toUpperCase(),
  closest: (sel: string) => (inside.includes(sel) ? {} : null),
});
const SHEET = '[role="dialog"][aria-label="Ari Copilot"]';

describe("which taps unlock sound (iOS only lets sound start inside a real tap)", () => {
  it("1. Send, the mic's check (Stop and review) and a suggestion chip, by click or touchend", () => {
    for (const type of ["click", "touchend"]) {
      expect(tapKind(el([SHEET, 'button[type="submit"]']), { type })).toBe("send");
      expect(tapKind(el([SHEET, '[aria-label="Stop and review"]']), { type })).toBe("confirm");
      expect(tapKind(el([SHEET, '[aria-label="Things you can ask"] button']), { type })).toBe("chip");
    }
  });

  it("2. Enter in the sheet's text box sends, so it unlocks too; Shift+Enter and other keys do not", () => {
    expect(tapKind(el([SHEET], "textarea"), { type: "keydown", key: "Enter" })).toBe("send");
    expect(tapKind(el([SHEET], "input"), { type: "keydown", key: "Enter" })).toBe("send");
    expect(tapKind(el([SHEET], "textarea"), { type: "keydown", key: "Enter", shiftKey: true })).toBe("other");
    expect(tapKind(el([SHEET], "textarea"), { type: "keydown", key: "a" })).toBe("other");
  });

  it("3. pointerdown is not a tap iOS accepts for sound, and nothing outside the sheet counts", () => {
    expect(tapKind(el([SHEET, 'button[type="submit"]']), { type: "pointerdown" })).toBe("other");
    expect(tapKind(el(['button[type="submit"]']), { type: "click" })).toBe("other");
    expect(tapKind(null, { type: "click" })).toBe("other");
    expect(tapKind(el([SHEET]), { type: "click" })).toBe("other"); // the voice picker, Mute, Close: no unlock
  });

  it("4. a sending tap unlocks, but never while Ari's own audio is playing (it would cut Ari off)", () => {
    for (const k of ["send", "confirm", "chip"] as const) {
      expect(unlocksSound(k, false)).toBe(true);
      expect(unlocksSound(k, true)).toBe(false);
    }
    expect(unlocksSound("other", false)).toBe(false);
  });
});

describe("playback waits for the mic to stop fully (iOS can route sound to the quiet earpiece after listening)", () => {
  it("5. while the mic listens: wait", () => {
    expect(playbackGate({ listening: true, sinceMicEndMs: null })).toEqual({ kind: "wait", ms: 50 });
  });

  it("6. just after the mic stopped: wait out the settle time; after it, or with no mic use: go", () => {
    expect(SETTLE_MS).toBe(300);
    expect(playbackGate({ listening: false, sinceMicEndMs: 100 })).toEqual({ kind: "wait", ms: 200 });
    expect(playbackGate({ listening: false, sinceMicEndMs: 300 })).toEqual({ kind: "go" });
    expect(playbackGate({ listening: false, sinceMicEndMs: null })).toEqual({ kind: "go" });
  });

  it("7. the wait has a ceiling: still listening after it, Ari stays quiet (the person is talking)", () => {
    expect(LISTEN_WAIT_MS).toBe(4000);
    expect(playbackGate({ listening: true, sinceMicEndMs: null, waitedMs: 4000 })).toEqual({ kind: "skip" });
  });

  it("8. before playing, ask iOS for the speaker route ('playback'), not play-and-record", () => {
    const nav = { audioSession: { type: "play-and-record" } };
    expect(preferSpeaker(nav)).toBe(true);
    expect(nav.audioSession.type).toBe("playback");
    expect(preferSpeaker(nav)).toBe(false); // already set
    expect(preferSpeaker({})).toBe(false); // browsers without the API: nothing to do
    expect(preferSpeaker({ audioSession: undefined })).toBe(false);
  });
});

describe("never silent without a reason", () => {
  it("9. any play() error goes straight to the browser's voice", () => {
    expect(afterPlay("played")).toBe("done");
    expect(afterPlay("error")).toBe("browser");
  });

  it("10. the browser's voice failing too (error, never starting, or missing) shows the one caption line", () => {
    expect(afterBrowser("started")).toBe("done");
    for (const r of ["error", "timeout", "unsupported"] as const) expect(afterBrowser(r)).toBe("blocked");
    expect(BLOCKED_LINE).toBe("Sound is blocked on this device. Check the silent switch.");
  });
});
