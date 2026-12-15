// a-ios-voice (Lance, Dec 14): why Ari was silent on an iPhone, as pure rules. iOS lets sound start only inside a real
// tap (click / touchend / a key, not pointerdown), can leave sound on the quiet earpiece right after the mic listened, and
// can block both the audio clip and the browser's voice. sharedPlayer.ts and useAriVoice carry these out.

export const BLOCKED_LINE = "Sound is blocked on this device. Check the silent switch.";
export const SETTLE_MS = 300; // after the mic has fully ended, before Ari plays
export const LISTEN_WAIT_MS = 4000; // longest Ari waits for the mic to end; still listening after that, Ari stays quiet
export const BROWSER_START_MS = 3000; // the browser's voice must start within this, or it counts as blocked

const SHEET = '[role="dialog"][aria-label="Ari Copilot"]';
const TAP_EVENTS = new Set(["click", "touchend"]);

export type TapKind = "send" | "confirm" | "chip" | "other";
type Target = { tagName?: string; closest: (selector: string) => unknown } | null;

// Which tap this is. Only taps that send (Send, Enter in the text box, a suggestion chip) or confirm the mic's words
// (the check) count: they are the taps right before Ari answers out loud.
export function tapKind(target: Target, event: { type: string; key?: string; shiftKey?: boolean }): TapKind {
  if (!target || !target.closest(SHEET)) return "other";
  if (event.type === "keydown") {
    const tag = (target.tagName ?? "").toUpperCase();
    return event.key === "Enter" && !event.shiftKey && (tag === "TEXTAREA" || tag === "INPUT") ? "send" : "other";
  }
  if (!TAP_EVENTS.has(event.type)) return "other";
  if (target.closest('button[type="submit"]')) return "send";
  if (target.closest('[aria-label="Stop and review"]')) return "confirm";
  if (target.closest('[aria-label="Things you can ask"] button')) return "chip";
  return "other";
}

// A sending tap unlocks the shared player, unless Ari's own audio is playing on it (the silent clip would cut Ari off).
export function unlocksSound(kind: TapKind, playing: boolean): boolean {
  return kind !== "other" && !playing;
}

export type Gate = { kind: "go" } | { kind: "wait"; ms: number } | { kind: "skip" };

// Ari plays only once the mic has fully stopped, plus a short settle, so iOS has left the recording (earpiece) route.
export function playbackGate({ listening, sinceMicEndMs, waitedMs = 0 }: { listening: boolean; sinceMicEndMs: number | null; waitedMs?: number }): Gate {
  if (listening) return waitedMs >= LISTEN_WAIT_MS ? { kind: "skip" } : { kind: "wait", ms: 50 };
  if (sinceMicEndMs !== null && sinceMicEndMs < SETTLE_MS) return { kind: "wait", ms: SETTLE_MS - sinceMicEndMs };
  return { kind: "go" };
}

// iOS (Safari 16.4+): ask for the speaker route before playing. Returns true when it changed something.
export function preferSpeaker(nav: { audioSession?: { type: string } }): boolean {
  const session = nav.audioSession;
  if (!session || session.type === "playback") return false;
  try {
    session.type = "playback";
  } catch {
    return false;
  }
  return true;
}

// The clip failed to play: the browser's voice says the same words. Both failing: one caption line says why.
export function afterPlay(result: "played" | "error"): "done" | "browser" {
  return result === "played" ? "done" : "browser";
}
export function afterBrowser(result: "started" | "error" | "timeout" | "unsupported"): "done" | "blocked" {
  return result === "started" ? "done" : "blocked";
}
