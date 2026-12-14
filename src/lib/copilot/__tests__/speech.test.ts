import { describe, expect, it } from "vitest";
import {
  DENIED_LINE,
  SPOKEN_MAX,
  UNSUPPORTED_LINE,
  getRecognitionCtor,
  idleMic,
  micReducer,
  speechErrorLine,
  trimSpoken,
} from "../speech";

describe("trimSpoken", () => {
  it("collapses whitespace and trims", () => {
    expect(trimSpoken("  put   the ones\n I picked  side by side ")).toBe("put the ones I picked side by side");
  });
  it("cuts spoken text at 200 characters (the voice limit)", () => {
    expect(SPOKEN_MAX).toBe(200);
    const long = "word ".repeat(80);
    const out = trimSpoken(long);
    expect(out.length).toBeLessThanOrEqual(200);
    expect(out.endsWith(" ")).toBe(false);
  });
  it("empty in, empty out", () => {
    expect(trimSpoken("   ")).toBe("");
  });
});

describe("getRecognitionCtor", () => {
  class Std {}
  class Webkit {}
  it("prefers the standard name, then webkit's, else null", () => {
    expect(getRecognitionCtor({ SpeechRecognition: Std, webkitSpeechRecognition: Webkit })).toBe(Std);
    expect(getRecognitionCtor({ webkitSpeechRecognition: Webkit })).toBe(Webkit);
    expect(getRecognitionCtor({})).toBeNull();
    expect(getRecognitionCtor(undefined)).toBeNull();
  });
});

describe("speechErrorLine", () => {
  it("denied mic", () => {
    expect(speechErrorLine("not-allowed")).toBe(DENIED_LINE);
    expect(speechErrorLine("service-not-allowed")).toBe(DENIED_LINE);
    expect(DENIED_LINE).toMatch(/mic is blocked/i);
    expect(DENIED_LINE).toMatch(/type/i);
  });
  it("heard nothing, no mic, no network: each a short plain line", () => {
    expect(speechErrorLine("no-speech")).toMatch(/didn't catch/i);
    expect(speechErrorLine("audio-capture")).toMatch(/microphone/i);
    expect(speechErrorLine("network")).toMatch(/internet/i);
  });
  it("aborted is silent; anything unknown gets a generic line", () => {
    expect(speechErrorLine("aborted")).toBe("");
    expect(speechErrorLine("something-new")).toMatch(/type/i);
  });
  it("unsupported line", () => {
    expect(UNSUPPORTED_LINE).toBe("Voice isn't available in this browser. Type instead.");
  });
});

describe("micReducer", () => {
  it("idle -> listening on start, captions follow the words", () => {
    let s = micReducer(idleMic, { type: "start" });
    expect(s.phase).toBe("listening");
    s = micReducer(s, { type: "words", text: "put the", final: false });
    expect(s).toMatchObject({ phase: "listening", caption: "put the" });
    s = micReducer(s, { type: "words", text: "put the ones I picked side by side", final: true });
    expect(s.caption).toBe("put the ones I picked side by side");
  });
  it("end returns to idle and keeps nothing on screen", () => {
    let s = micReducer(idleMic, { type: "start" });
    s = micReducer(s, { type: "words", text: "hello", final: true });
    s = micReducer(s, { type: "end" });
    expect(s).toEqual({ ...idleMic });
  });
  it("a second start while listening changes nothing", () => {
    const s = micReducer(idleMic, { type: "start" });
    expect(micReducer(s, { type: "start" })).toBe(s);
  });
  it("denied: shows the line and returns to idle with the line kept", () => {
    let s = micReducer(idleMic, { type: "start" });
    s = micReducer(s, { type: "error", code: "not-allowed" });
    expect(s).toMatchObject({ phase: "idle", line: DENIED_LINE, caption: "" });
    s = micReducer(s, { type: "end" });
    expect(s.line).toBe(DENIED_LINE); // the line survives the recogniser's own end event
  });
  it("starting again clears the old line", () => {
    let s = micReducer(idleMic, { type: "error", code: "no-speech" });
    expect(s.line).not.toBe("");
    s = micReducer(s, { type: "start" });
    expect(s.line).toBe("");
  });
  it("cancel (Esc, close, tab hidden) goes idle with no line", () => {
    let s = micReducer(idleMic, { type: "start" });
    s = micReducer(s, { type: "words", text: "hi", final: false });
    s = micReducer(s, { type: "cancel" });
    expect(s).toEqual({ ...idleMic });
  });
  it("aborted errors are silent", () => {
    const s = micReducer(micReducer(idleMic, { type: "start" }), { type: "error", code: "aborted" });
    expect(s.line).toBe("");
  });
});
