"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { aboutPercent } from "@/lib/aboutPercent";

// Only one tip open at a time, whatever opened it (hover, focus or tap).
let closeOpenTip: (() => void) | null = null;

// Lance, Dec 10: the Where it led figure ("2 of 11") shows "2 of 11 · about 18%" on mouse hover, keyboard focus or a
// phone tap. The tip is only in the page while open, so the percent is never on screen by default. Existing popover
// colors (the chart tooltip's), no motion. Escape, a tap outside, or a second tap closes it.
export function PercentTip({ value, count, total, children }: { value: string; count: number; total: number; children: ReactNode }) {
  const percent = aboutPercent(count, total);
  const [open, setOpen] = useState(false);
  const pointer = useRef<string | null>(null); // the last press's pointer type: "mouse", "touch", "pen" or null (keyboard)
  const wrap = useRef<HTMLSpanElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    if (closeOpenTip && closeOpenTip !== close) closeOpenTip();
    closeOpenTip = close;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      if (closeOpenTip === close) closeOpenTip = null;
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  if (!percent) return <>{children}</>;
  const text = `${value} · ${percent}`;
  return (
    // Hover is tracked on the wrapper (button and tip), so the pointer can move onto the tip without it closing (WCAG 1.4.13).
    <span
      ref={wrap}
      className="relative inline-flex"
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => {
        const button = e.currentTarget.querySelector("button");
        if (e.pointerType === "mouse" && !button?.matches(":focus-visible")) setOpen(false);
      }}
    >
      <button
        type="button"
        data-percent-trigger
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        className="flex min-h-11 cursor-help flex-col items-end justify-center rounded-md text-right"
        onPointerDown={(e) => (pointer.current = e.pointerType)}
        // Keyboard focus opens it; a tap's focus doesn't (the tap's click does), so a tap never opens and closes at once.
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => {
          if (pointer.current === "touch" || pointer.current === "pen") setOpen((o) => !o); // a second tap closes it
          else setOpen(true); // mouse (hover already showed it) or Enter/Space: show it; Escape hides it
          pointer.current = null;
        }}
      >
        {children}
      </button>
      {/* Screen readers hear the percent when it opens (the description alone is attached too late to be read on focus). */}
      {/* Visually hidden like sr-only, but not that class: each row keeps exactly one .sr-only (its words). */}
      <span role="status" className="absolute -m-px h-px w-px overflow-hidden border-0 p-0 whitespace-nowrap [clip-path:inset(50%)]">
        {open ? text : ""}
      </span>
      {open && (
        // pt-1 instead of a margin: no dead gap between the figure and the tip for the pointer to cross.
        <span className="absolute top-full right-0 z-20 pt-1">
          <span
            id={id}
            role="tooltip"
            data-percent-tip
            className="block rounded-lg border bg-popover px-3 py-1.5 text-sm whitespace-nowrap text-popover-foreground shadow-md"
          >
            {text}
          </span>
        </span>
      )}
    </span>
  );
}
