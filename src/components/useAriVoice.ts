"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { afterServer, planSpeech, type ServerOutcome } from "@/lib/voice/plan";
import { BLOCKED_LINE, afterBrowser, afterPlay, playbackGate, tapKind, unlocksSound } from "@/lib/voice/playback";
import { isPlayingClip, playClip, speakInBrowser, stopSound, unlockInTap } from "@/lib/voice/sharedPlayer";
import { VOICE_CHOICE_KEY, VOICE_MUTED_KEY, parseMuted, parseVoiceChoice, type VoiceChoice, type VoiceKey } from "@/lib/voice/voices";

// Ari talks back (Phase 3). Speaks each new Copilot reply in the picked voice: the server's ElevenLabs audio first, the
// browser's own voice if that isn't available, otherwise nothing. The caption is the reply on screen, always shown.
const CHANGE_EVENT = "reroute:ari-voice";
const read = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {}
  window.dispatchEvent(new Event(CHANGE_EVENT));
};
const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};

export type AriVoice = {
  enabled: boolean;
  choice: VoiceChoice;
  muted: boolean;
  setChoice: (c: VoiceChoice) => void;
  toggleMute: () => void;
  stop: () => void; // stops anything playing (the mic calls it so Ari never talks over the person)
  onMic: (listening: boolean) => void; // the mic's state: Ari waits until it has fully stopped (iOS earpiece route)
  soundLine: string | null; // one caption line when sound is blocked on this device, else null
};

// `token` is the server's signature for the words Ari produced; without a matching one, only the browser's voice is used.
export function useAriVoice({ enabled, open, reply, token }: { enabled: boolean; open: boolean; reply: string | null; token: unknown }): AriVoice {
  const choice = parseVoiceChoice(useSyncExternalStore(subscribe, () => read(VOICE_CHOICE_KEY), () => null));
  const muted = parseMuted(useSyncExternalStore(subscribe, () => read(VOICE_MUTED_KEY), () => null));

  const latest = useRef({ choice, muted, enabled, token });
  useEffect(() => {
    latest.current = { choice, muted, enabled, token };
  }, [choice, muted, enabled, token]);

  const run = useRef(0); // each reply gets a number; a late answer for an older one is dropped
  const ctl = useRef<AbortController | null>(null);
  const url = useRef<string | null>(null);
  const mic = useRef({ listening: false, endedAt: null as number | null });
  // The blocked line belongs to one reply; a new reply, Off or Mute hides it (worked out while rendering, below).
  const [blocked, setBlocked] = useState<string | null>(null);

  const stop = useCallback(() => {
    run.current += 1;
    ctl.current?.abort();
    ctl.current = null;
    stopSound();
    if (url.current) {
      URL.revokeObjectURL(url.current);
      url.current = null;
    }
  }, []);

  // The mic started: Ari stops at once. It ended: note when, so playback waits for it to settle.
  const onMic = useCallback(
    (listening: boolean) => {
      const was = mic.current.listening;
      mic.current.listening = listening;
      if (listening && !was) stop();
      if (!listening && was) mic.current.endedAt = Date.now();
    },
    [stop],
  );

  // The browser's own voice; if it fails too, one caption line says why (never silent without a reason).
  const browserSpeak = useCallback(async (text: string, mine: number, forReply: string | null) => {
    const result = await speakInBrowser(text);
    if (mine === run.current) setBlocked(afterBrowser(result) === "blocked" ? forReply : null);
  }, []);

  const speak = useCallback(async (text: string, voice: VoiceKey, token: unknown, forReply: string | null) => {
    const mine = run.current;
    const c = new AbortController();
    ctl.current = c;
    let outcome: ServerOutcome = "network";
    let blob: Blob | null = null;
    try {
      const res = await fetch("/api/ari-voice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, voice, token }), signal: c.signal });
      if (res.ok && (res.headers.get("content-type") ?? "").startsWith("audio/")) {
        blob = await res.blob();
        outcome = "audio";
      } else {
        const data = (await res.json().catch(() => null)) as { kind?: ServerOutcome } | null;
        outcome = data?.kind ?? "failed";
      }
    } catch {
      if (c.signal.aborted) return; // stopped on purpose
      outcome = "network";
    }
    if (mine !== run.current) return; // a newer reply, a mute or a close came first
    // Wait until the mic has fully stopped (plus a short settle), so iOS plays on the speaker, not the earpiece.
    const began = Date.now();
    for (;;) {
      const m = mic.current;
      const gate = playbackGate({ listening: m.listening, sinceMicEndMs: m.endedAt === null ? null : Date.now() - m.endedAt, waitedMs: Date.now() - began });
      if (gate.kind === "go") break;
      if (gate.kind === "skip") return; // the person is talking: the caption is enough
      await new Promise((r) => window.setTimeout(r, gate.ms));
      if (mine !== run.current) return;
    }
    const next = afterServer(outcome);
    if (next === "play" && blob) {
      const src = URL.createObjectURL(blob);
      url.current = src;
      const result = await playClip(src, () => {
        if (url.current !== src) return;
        URL.revokeObjectURL(src);
        url.current = null;
      });
      // Any play() error: straight to the browser's voice.
      if (mine !== run.current) return;
      if (afterPlay(result) === "browser") void browserSpeak(text, mine, forReply);
      else setBlocked(null);
    } else if (next === "browser") {
      void browserSpeak(text, mine, forReply);
    }
  }, [browserSpeak]);

  // A new reply: stop whatever was playing, then speak this one if the person has a voice on.
  const prevReply = useRef<string | null>(null);
  useEffect(() => {
    if (reply === prevReply.current) return;
    prevReply.current = reply;
    stop();
    const plan = planSpeech({ ...latest.current, reply });
    if (plan.kind !== "speak") return;
    const t = latest.current.token as { text?: unknown } | null;
    if (t && t.text === plan.text) void speak(plan.text, plan.voice, t, reply);
    else void browserSpeak(plan.text, run.current, reply); // words Ari didn't send through the server (e.g. "Okay, I took you back.")
  }, [reply, stop, speak, browserSpeak]);

  // Unlock the shared player inside each sending tap (Send, Enter, a chip, the mic's check) while a voice is on. iOS
  // only lets sound start inside a real tap: click, touchend or a key (pointerdown does not count), and the reply's
  // audio arrives after the network, outside the tap.
  const wantsSound = enabled && open && choice !== "off" && !muted;
  useEffect(() => {
    if (!wantsSound) return;
    const onTap = (e: Event) => {
      const k = e as KeyboardEvent;
      const kind = tapKind(e.target instanceof Element ? e.target : null, { type: e.type, key: k.key, shiftKey: k.shiftKey });
      if (unlocksSound(kind, isPlayingClip())) unlockInTap();
    };
    const events = ["click", "touchend", "keydown"] as const;
    for (const t of events) document.addEventListener(t, onTap, { capture: true });
    return () => {
      for (const t of events) document.removeEventListener(t, onTap, { capture: true });
    };
  }, [wantsSound]);

  // Closing the sheet or hiding the tab stops the sound. A page change does not: Ari's own replies often navigate
  // ("Opening Compare…"), and the sheet stays open across it (reviewer HIGH, Dec 13).
  useEffect(() => {
    if (!open) stop();
  }, [open, stop]);
  useEffect(() => stop, [stop]); // unmount
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") stop();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [stop]);

  return {
    enabled,
    choice,
    muted,
    stop,
    onMic,
    soundLine: wantsSound && reply !== null && blocked === reply ? BLOCKED_LINE : null,
    setChoice: (c) => {
      if (c === "off") stop();
      write(VOICE_CHOICE_KEY, c);
    },
    toggleMute: () => {
      if (!muted) stop();
      write(VOICE_MUTED_KEY, muted ? "0" : "1");
    },
  };
}
