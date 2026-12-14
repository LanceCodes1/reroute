// Tap-to-talk for Ari Copilot (Phase 2, Lance Dec 12; confirm step Dec 13). The browser turns speech into text; the check puts it in the
// text box and only Send sends it, through the typed path (/api/copilot, same caps and checks). Pure helpers and the mic state machine; the component owns the browser bits.
export const SPOKEN_MAX = 200; // the voice limit Lance approved

export const UNSUPPORTED_LINE = "Voice isn't available in this browser. Type instead.";
export const DENIED_LINE = "The mic is blocked. Type instead, or allow it in your browser settings.";
export const PRIVACY_NOTE = "Your browser turns speech into text and may send it to its speech service.";

// What the browser's recogniser gives us, as little as we use.
export type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
export type RecognitionCtor = new () => RecognitionLike;

export function getRecognitionCtor(win: { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown } | undefined): RecognitionCtor | null {
  if (!win) return null;
  return ((win.SpeechRecognition ?? win.webkitSpeechRecognition) as RecognitionCtor | undefined) ?? null;
}

export function trimSpoken(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, SPOKEN_MAX).trim();
}

export function speechErrorLine(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return DENIED_LINE;
    case "no-speech":
      return "I didn't catch anything. Tap the mic and try again.";
    case "audio-capture":
      return "I can't find a microphone. Type instead.";
    case "network":
      return "Voice needs an internet connection. Type instead.";
    case "aborted":
      return ""; // we stopped it ourselves
    default:
      return "Voice didn't work just now. Type instead.";
  }
}

export type MicState = { phase: "idle" | "listening"; caption: string; line: string };
export const idleMic: MicState = { phase: "idle", caption: "", line: "" };
export type MicEvent =
  | { type: "start" }
  | { type: "words"; text: string; final: boolean }
  | { type: "end" }
  | { type: "cancel" }
  | { type: "error"; code: string };

export function micReducer(s: MicState, e: MicEvent): MicState {
  switch (e.type) {
    case "start":
      return s.phase === "listening" ? s : { phase: "listening", caption: "", line: "" };
    case "words":
      return s.phase === "listening" ? { ...s, caption: e.text } : s;
    case "end":
      return { ...s, phase: "idle", caption: "" }; // an error's line survives the recogniser's own end event
    case "cancel":
      return s.phase === "idle" && !s.caption && !s.line ? s : { ...idleMic };
    case "error":
      return { phase: "idle", caption: "", line: speechErrorLine(e.code) };
  }
}
