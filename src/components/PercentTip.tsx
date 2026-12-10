"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { aboutPercent } from "@/lib/aboutPercent";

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
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  if (!percent) return <>{children}</>;
  return (
    <span ref={wrap} className="relative inline-flex">
      <button
        type="button"
        data-percent-trigger
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        className="flex cursor-help flex-col items-end rounded-md text-right"
        onPointerDown={(e) => (pointer.current = e.pointerType)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && !e.currentTarget.matches(":focus-visible") && setOpen(false)}
        // Keyboard focus opens it; a tap's focus doesn't (the tap's click does), so a tap never opens and closes at once.
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => {
          if (pointer.current === "mouse") setOpen(true); // hover already showed it; a click keeps it
          else setOpen((o) => !o); // tap, pen, Enter or Space
          pointer.current = null;
        }}
      >
        {children}
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          data-percent-tip
          className="absolute top-full right-0 z-10 mt-1 rounded-lg border bg-popover px-3 py-1.5 text-sm whitespace-nowrap text-popover-foreground shadow-md"
        >
          {value} · {percent}
        </span>
      )}
    </span>
  );
}
