import { BROWSER_START_MS, preferSpeaker } from "./playback";

// a-ios-voice (Lance, Dec 14): ONE audio element for Ari's voice, shared by every reply. iOS only lets an element play
// after it was started inside a real tap, so the sending tap (Send, Enter, a chip, the mic's check) plays a silent clip on
// it and primes the browser's voice in the same tap; the reply, which arrives after the network, then plays on it.
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

let player: HTMLAudioElement | null = null;

function getPlayer(): HTMLAudioElement {
  if (!player) {
    player = new Audio();
    player.setAttribute("playsinline", "");
  }
  return player;
}

// True while a real clip (not the silent unlock clip) is playing: a tap then must not replace it.
export function isPlayingClip(): boolean {
  return !!player && !player.paused && !player.src.startsWith("data:");
}

// Must run synchronously inside the tap's own event handler.
export function unlockInTap(): void {
  const p = getPlayer();
  try {
    p.src = SILENT;
    const started = p.play();
    started?.then(
      () => {
        if (p.src === SILENT) p.pause();
      },
      () => {},
    );
  } catch {}
  try {
    const synth = window.speechSynthesis;
    if (synth && typeof SpeechSynthesisUtterance !== "undefined" && !synth.speaking) {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0; // silent: only primes the browser's voice for later, after the network
      synth.speak(u);
    }
  } catch {}
}

// Plays a clip on the shared player, on the speaker route. Resolves "error" on any play() failure.
export function playClip(src: string, onEnded: () => void): Promise<"played" | "error"> {
  const p = getPlayer();
  preferSpeaker(navigator as unknown as { audioSession?: { type: string } });
  p.src = src;
  p.addEventListener("ended", onEnded, { once: true });
  try {
    return p.play().then(
      () => "played" as const,
      () => "error" as const,
    );
  } catch {
    return Promise.resolve("error");
  }
}

// The browser's own voice. "timeout": it never started (iOS blocks it without a tap), so it counts as blocked.
// A stop on purpose (canceled / interrupted) is not a failure.
export function speakInBrowser(text: string): Promise<"started" | "error" | "timeout" | "unsupported"> {
  return new Promise((resolve) => {
    let synth: SpeechSynthesis | undefined;
    try {
      synth = window.speechSynthesis;
    } catch {}
    if (!synth || typeof SpeechSynthesisUtterance === "undefined") return resolve("unsupported");
    preferSpeaker(navigator as unknown as { audioSession?: { type: string } });
    let settled = false;
    const finish = (r: "started" | "error" | "timeout") => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(r);
    };
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.onstart = () => finish("started");
    u.onerror = (e) => finish(e.error === "canceled" || e.error === "interrupted" ? "started" : "error");
    const timer = window.setTimeout(() => finish(synth.speaking ? "started" : "timeout"), BROWSER_START_MS);
    try {
      synth.speak(u);
    } catch {
      finish("error");
    }
  });
}

export function stopSound(): void {
  player?.pause(); // always: harmless when already paused, and a paused flag can lag behind a just-started play()
  try {
    window.speechSynthesis?.cancel();
  } catch {}
}
