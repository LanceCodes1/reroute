"use client";

import { useCallback, useEffect, useReducer, useRef, useSyncExternalStore } from "react";
import { getRecognitionCtor, idleMic, micReducer, trimSpoken, type RecognitionLike } from "@/lib/copilot/speech";

// Push-to-talk (Lance, Dec 12). The browser's recogniser is only built and started on a tap, so the mic permission is never
// asked for on load or when the sheet opens. The spoken text goes to onSpoken, which is the same typed path.
const STOP_WATCHDOG_MS = 4000;
const HOLD_MS = 400; // held at least this long: release sends (push-to-talk). A quicker tap keeps listening until the next tap.
const nowMs = () => Date.now(); // an event-handler clock, kept out of render

const noSubscribe = () => () => {};
const supportNow = (): boolean => getRecognitionCtor(window as never) !== null;

export function useCopilotMic({ onSpoken, busy }: { onSpoken: (text: string) => void; busy: boolean }) {
  const supported = useSyncExternalStore<boolean | null>(noSubscribe, supportNow, () => null);
  const [state, dispatch] = useReducer(micReducer, idleMic);
  const rec = useRef<RecognitionLike | null>(null);
  const said = useRef("");
  const cancelled = useRef(false);
  const errored = useRef(false);
  const startedAt = useRef<number | null>(null); // when the recogniser really began (after any permission prompt)
  const downAt = useRef<number | null>(null);
  const skipUp = useRef(false);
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
    startedAt.current = null;
    // Every handler ignores a recogniser that is no longer the current one (cancelled, or replaced by a newer session).
    r.onstart = () => {
      if (rec.current === r) startedAt.current = nowMs();
    };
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

  // Pointer: press to start, release after a real hold to send; a quick tap keeps listening, and the next tap sends.
  const press = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      skipUp.current = false; // never carry a missed release over from an earlier press
      if (rec.current) {
        skipUp.current = true; // the second tap of a tap-to-talk: this press sends
        stop();
        return;
      }
      downAt.current = nowMs();
      start();
    },
    onPointerUp: () => {
      if (skipUp.current) {
        skipUp.current = false;
        return;
      }
      downAt.current = null;
      // A hold is measured from when the mic really started. Letting go during a first-time permission prompt (before it
      // started) is a tap: keep listening.
      const began = startedAt.current;
      if (began !== null && nowMs() - began >= HOLD_MS) stop();
    },
    onPointerCancel: () => {
      downAt.current = null;
      skipUp.current = false;
      if (rec.current) cancel();
    },
    // A click with no pointer behind it is the keyboard (Enter or Space): toggle.
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      if (e.detail !== 0) return;
      if (rec.current) stop();
      else start();
    },
  };

  return { supported, state, listening, cancel, press };
}
