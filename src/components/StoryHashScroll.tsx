"use client";

import { useEffect } from "react";

// a-video-polish: the browser jumps to #id before the page has settled (fonts, hero art, hydration), so the target can drift.
// Re-align it on mount, when fonts are ready, on load and once more shortly after, and stop for good the moment the
// visitor scrolls, taps, clicks or uses a key (passive listeners: scrolling is never blocked or hijacked).
export function StoryHashScroll({ id }: { id: string }) {
  useEffect(() => {
    if (window.location.hash !== `#${id}`) return;
    const target = document.getElementById(id);
    if (!target) return;
    let stopped = false;
    const stop = () => {
      stopped = true;
    };
    const align = () => {
      if (!stopped) target.scrollIntoView({ block: "start", behavior: "instant" });
    };
    const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    for (const e of events) window.addEventListener(e, stop, { passive: true, once: true });
    align();
    document.fonts?.ready.then(align);
    window.addEventListener("load", align, { once: true });
    const late = window.setTimeout(align, 1200);
    const end = window.setTimeout(stop, 2500);
    return () => {
      stop();
      window.clearTimeout(late);
      window.clearTimeout(end);
      window.removeEventListener("load", align);
      for (const e of events) window.removeEventListener(e, stop);
    };
  }, [id]);
  return null;
}
