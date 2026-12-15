"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GUIDE_BUTTON_LABEL, GUIDE_CLOSE_LABEL, GUIDE_TITLE, type PageGuide as Guide } from "@/lib/guide";

// Page guide (Round 2): a small "Show me how" button with Ari's icon, in line with the page's title, that opens 2-3 short
// steps. Closed until asked. Not modal: no backdrop, no focus trap, the page keeps working underneath. Got it, Esc, a tap
// outside or moving to another page closes it; Got it and Esc put focus back on the button. No motion under Reduce Motion.
export function PageGuide({ guide, pathname }: { guide: Guide; pathname: string }) {
  // Open only on the page it was opened from, so navigating closes it (like the More sheet).
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  // Chosen when it opens: a page with nothing picked gets its own steps, so a step never names a missing button.
  const [steps, setSteps] = useState(guide.steps);

  function close(refocus: boolean) {
    setOpenAt(null);
    if (refocus) button.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return; // another control already used this Esc
      const inside = panel.current?.contains(document.activeElement);
      setOpenAt(null);
      if (inside) button.current?.focus(); // focus moves back only from inside the steps
    };
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpenAt(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    // Phones: its own slim row above the title (pulled up into the page's top padding). From md up: laid over the page,
    // in the page's own column, level with the title. Only the button and the steps take taps; the rest lets them through.
    <div role="region" aria-label="Page help" data-page-guide className="pointer-events-none relative z-20 -mb-6 md:absolute md:inset-x-0 md:top-0 md:mb-0">
      <div className={`mx-auto flex w-full justify-end px-4 pt-3 ${guide.frame.width} ${guide.frame.top}`}>
        <div className="pointer-events-auto relative">
          <button
            ref={button}
            type="button"
            aria-expanded={open}
            aria-controls={open ? `${id}-steps` : undefined}
            aria-haspopup="dialog"
            onClick={() => {
              if (open) return close(false);
              const empty = guide.empty && !document.querySelector(guide.empty.whenMissing);
              setSteps(empty ? guide.empty!.steps : guide.steps);
              setOpenAt(pathname);
            }}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-edge bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <Sparkles aria-hidden className="size-4 text-primary" />
            {GUIDE_BUTTON_LABEL}
          </button>
          {open && (
            <div
              ref={panel}
              id={`${id}-steps`}
              role="dialog"
              aria-modal="false"
              aria-labelledby={`${id}-title`}
              tabIndex={-1}
              className="absolute top-full right-0 mt-2 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-3 rounded-[20px] border bg-card p-5 text-card-foreground shadow-lg motion-safe:animate-in motion-safe:fade-in"
            >
              <p id={`${id}-title`} className="flex items-center gap-2 font-heading text-lg leading-tight font-bold">
                <Sparkles aria-hidden className="size-5 text-primary" />
                {GUIDE_TITLE}
              </p>
              <ol className="flex list-decimal flex-col gap-2 pl-5 text-base">
                {steps.map((step, i) => (
                  <li key={i}>
                    {step.parts.map((part, j) => (part.control ? <strong key={j}>{part.text}</strong> : <span key={j}>{part.text}</span>))}
                  </li>
                ))}
              </ol>
              <Button size="action" className="w-full sm:w-fit" onClick={() => close(true)}>
                {GUIDE_CLOSE_LABEL}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
