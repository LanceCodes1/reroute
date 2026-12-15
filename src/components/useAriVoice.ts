"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { afterServer, planSpeech, type ServerOutcome } from "@/lib/voice/plan";
import { VOICE_CHOICE_KEY, VOICE_MUTED_KEY, parseMuted, parseVoiceChoice, type VoiceChoice, type VoiceKey } from "@/lib/voice/voices";

// Ari talks back (Phase 3). Speaks each new Copilot reply in the picked voice: the server's ElevenLabs audio first, the
// browser's own voice if that isn't available, otherwise nothing. The caption is the reply on screen, always shown.
const CHANGE_EVENT = "reroute:ari-voice";
// A silent clip played on the person's first tap, so phones (iOS) let the same player speak later, after the network.
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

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

// Plays one clip on the shared player (module level, so the hook never mutates the element itself). `unlock` stops at once.
function playClip(p: HTMLAudioElement, src: string, on: { ended: () => void; blocked: () => void }, unlock = false) {
  p.src = src;
  p.addEventListener("ended", on.ended, { once: true });
  p.play().then(
    () => {
      if (unlock) p.pause();
    },
    on.blocked,
  );
}

export type AriVoice = {
  enabled: boolean;
  choice: VoiceChoice;
  muted: boolean;
  setChoice: (c: VoiceChoice) => void;
  toggleMute: () => void;
  stop: () => void; // stops anything playing (the mic calls it so Ari never talks over the person)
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
  const player = useRef<HTMLAudioElement | null>(null); // one player, unlocked by a tap and reused
  const url = useRef<string | null>(null);

  const stop = useCallback(() => {
    run.current += 1;
    ctl.current?.abort();
    ctl.current = null;
    player.current?.pause();
    if (url.current) {
      URL.revokeObjectURL(url.current);
      url.current = null;
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {}
  }, []);

  const browserSpeak = (text: string) => {
    try {
      if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") return; // captions only
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      window.speechSynthesis.speak(u);
    } catch {}
  };

  const speak = useCallback(async (text: string, voice: VoiceKey, token: unknown) => {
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
    const next = afterServer(outcome);
    if (next === "play" && blob) {
      if (!player.current) player.current = new Audio();
      const src = URL.createObjectURL(blob);
      url.current = src;
      playClip(player.current, src, {
        ended: () => {
          if (url.current !== src) return;
          URL.revokeObjectURL(src);
          url.current = null;
        },
        blocked: () => {
          if (mine === run.current) browserSpeak(text); // playback blocked (e.g. no tap yet): the browser's voice instead
        },
      });
    } else if (next === "browser") {
      browserSpeak(text);
    }
  }, []);

  // A new reply: stop whatever was playing, then speak this one if the person has a voice on.
  const prevReply = useRef<string | null>(null);
  useEffect(() => {
    if (reply === prevReply.current) return;
    prevReply.current = reply;
    stop();
    const plan = planSpeech({ ...latest.current, reply });
    if (plan.kind !== "speak") return;
    const t = latest.current.token as { text?: unknown } | null;
    if (t && t.text === plan.text) void speak(plan.text, plan.voice, t);
    else browserSpeak(plan.text); // words Ari didn't send through the server (e.g. "Okay, I took you back.")
  }, [reply, stop, speak]);

  // Unlock the shared player on the first tap or key in this page while a voice is on (phones block sound after a fetch).
  const wantsSound = enabled && open && choice !== "off" && !muted;
  useEffect(() => {
    if (!wantsSound) return;
    const unlock = () => {
      if (player.current) return;
      player.current = new Audio();
      playClip(player.current, SILENT, { ended: () => {}, blocked: () => {} }, true);
    };
    document.addEventListener("pointerdown", unlock, { capture: true, once: true });
    document.addEventListener("keydown", unlock, { capture: true, once: true });
    return () => {
      document.removeEventListener("pointerdown", unlock, { capture: true });
      document.removeEventListener("keydown", unlock, { capture: true });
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
