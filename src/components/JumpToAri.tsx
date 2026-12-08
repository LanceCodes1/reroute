"use client";

import { ArrowDown } from "lucide-react";

// The Ask Ari panel's heading; it takes focus after the jump (tabIndex -1 there).
export const ASK_ARI_HEADING_ID = "ask-ari";

// Jumps to the Ask Ari panel and moves keyboard focus to its heading. Smooth scroll only when Reduce Motion is off.
// Without JavaScript it is a plain #ask-ari link.
export function JumpToAri({ className = "" }: { className?: string }) {
  return (
    <a
      href={`#${ASK_ARI_HEADING_ID}`}
      className={`inline-flex items-center gap-1 text-sm font-semibold text-primary underline underline-offset-4 ${className}`}
      onClick={(e) => {
        const target = document.getElementById(ASK_ARI_HEADING_ID);
        if (!target) return;
        e.preventDefault();
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
        target.focus({ preventScroll: true });
      }}
    >
      Jump to Ari
      <ArrowDown aria-hidden="true" className="size-4" />
    </a>
  );
}
