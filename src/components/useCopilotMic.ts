"use client";

import { useCallback, useEffect, useReducer, useRef, useSyncExternalStore } from "react";
import { getRecognitionCtor, idleMic, micReducer, trimSpoken, type RecognitionLike } from "@/lib/copilot/speech";

// Tap-to-talk with a confirm step (Lance, Dec 12; confirm step Dec 13). The browser's recogniser is only built and started on a tap, so the mic permission is never
// asked for on load or when the sheet opens. The spoken text goes to onSpoken, which only fills the text box: the person reviews it and presses Send.
const STOP_WATCHDOG_MS = 4000;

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
  const spoken = useRef(onSpoken);
  useEffect(() => {
    spoken.current = onSpoken;
  });
  const listening = state.phase === "listening";

  const cancel = useCallback(() => {
    cancelled.current = true;
    const r = rec.current;
    rec.current = null;
    try {
      r?.abort();
    } catch {}
    dispatch({ type: "cancel" });
  }, []);

  const stop = useCallback(() => {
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

  const start = useCallback(() => {
    if (rec.current || busy) return;
    const Ctor = getRecognitionCtor(window as never);
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "en-US";
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 1;
    said.current = "";
    cancelled.current = false;
    errored.current = false;
    // Every handler ignores a recogniser that is no longer the current one (cancelled, or replaced by a newer session).
    r.onresult = (e) => {
      if (rec.current !== r) return;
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
