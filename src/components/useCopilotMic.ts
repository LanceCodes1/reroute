"use client";

import { useCallback, useEffect, useReducer, useRef, useSyncExternalStore } from "react";
import { getRecognitionCtor, idleMic, micReducer, trimSpoken, type RecognitionLike } from "@/lib/copilot/speech";

// Tap-to-talk with a confirm step (Lance, Dec 12; confirm step Dec 13). The browser's recogniser is only built and started on a tap, so the mic permission is never
// asked for on load or when the sheet opens. The spoken text goes to onSpoken, which only fills the text box: the person reviews it and presses Send.
const STOP_WATCHDOG_MS = 4000;
const SILENCE_MS = 5000; // it listens through short pauses and stops itself after about 5 s of silence (Lance, Dec 15; was 3 s)

const noSubscribe = () => () => {};
const supportNow = (): boolean => getRecognitionCtor(window as never) !== null;

export function useCopilotMic({ onSpoken, busy }: { onSpoken: (text: string) => void; busy: boolean }) {
  const supported = useSyncExternalStore<boolean | null>(noSubscribe, supportNow, () => null);
  const [state, dispatch] = useReducer(micReducer, idleMic);
  const rec = useRef<RecognitionLike | null>(null);
  const said = useRef("");
  const cancelled = useRef(false);
  const errored = useRef(false);
  const finish = useRef<(() => void) | null>(null);
  const silence = useRef<number | undefined>(undefined);
  const stopRef = useRef<() => void>(() => {});
  const spoken = useRef(onSpoken);
  useEffect(() => {
    spoken.current = onSpoken;
  });
  const listening = state.phase === "listening";

  const cancel = useCallback(() => {
    window.clearTimeout(silence.current);
    cancelled.current = true;
    const r = rec.current;
    rec.current = null;
    try {
      r?.abort();
    } catch {}
    dispatch({ type: "cancel" });
  }, []);

  const stop = useCallback(() => {
    window.clearTimeout(silence.current);
    const r = rec.current;
    if (!r) return;
    try {
      r.stop();
    } catch {}
    // Some browsers never fire "end" after stop(): do not stay on "listening" for ever.
    window.setTimeout(() => {
      if (rec.current === r) finish.current?.();
    }, STOP_WATCHDOG_MS);
  }, []);

  useEffect(() => {
    stopRef.current = stop;
  });

  const start = useCallback(() => {
    if (rec.current || busy) return;
    const Ctor = getRecognitionCtor(window as never);
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "en-US";
    r.continuous = true; // short pauses do not end it; silence does (below)
    r.interimResults = true;
    r.maxAlternatives = 1;
    said.current = "";
    cancelled.current = false;
    errored.current = false;
    // Every handler ignores a recogniser that is no longer the current one (cancelled, or replaced by a newer session).
    // Silence is counted from the mic going live and from every new word.
    const armSilence = () => {
      window.clearTimeout(silence.current);
      silence.current = window.setTimeout(() => {
        if (rec.current === r) stopRef.current();
      }, SILENCE_MS);
    };
    r.onstart = () => {
      if (rec.current === r) armSilence();
    };
    r.onresult = (e) => {
      if (rec.current !== r) return;
      armSilence();
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += `${e.results[i][0].transcript} `;
      said.current = t.trim();
      dispatch({ type: "words", text: said.current, final: !!e.results[e.results.length - 1]?.isFinal });
    };
    r.onerror = (e) => {
      if (rec.current !== r) return;
      errored.current = true;
      dispatch({ type: "error", code: e.error });
    };
    const done = () => {
      if (rec.current !== r) return;
      window.clearTimeout(silence.current);
      rec.current = null;
      finish.current = null;
      if (cancelled.current) return;
      const text = trimSpoken(said.current);
      if (errored.current) return dispatch({ type: "end" });
      dispatch({ type: "end" });
      if (text) spoken.current(text);
      else dispatch({ type: "error", code: "no-speech" });
    };
    r.onend = done;
    finish.current = done;
    rec.current = r;
    dispatch({ type: "start" });
    try {
      r.start();
    } catch {
      rec.current = null;
      dispatch({ type: "error", code: "audio-capture" });
    }
  }, [busy]);

  // Never keep listening when the person leaves: tab hidden or the page unmounts.
  useEffect(() => {
    const hide = () => {
      if (document.hidden) cancel();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      cancelled.current = true;
      window.clearTimeout(silence.current);
      try {
        rec.current?.abort();
      } catch {}
    };
  }, [cancel]);

  // A tap (or Enter / Space) starts listening. Stopping is the check (stop) or the cross (cancel), never the mic button itself.
  const press = {
    onClick: () => {
      if (!rec.current) start();
    },
  };

  return { supported, state, listening, cancel, stop, press };
}
