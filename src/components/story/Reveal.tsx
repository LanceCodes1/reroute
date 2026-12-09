"use client";

import { inView, useAnimate, useReducedMotion } from "motion/react";
import { useEffect } from "react";
import { useHydrated } from "@/components/story/StoryScene";

// The entrance spring (U41): a small overshoot, then it settles. Transform and opacity only.
export const ENTER_SPRING = { type: "spring", stiffness: 260, damping: 20 } as const;
export const ENTER_OFFSET_PX = 28;

// Reusable entrance (U41): the item slides up and settles with a small spring the first time it enters the screen.
// - The first HTML is untouched (no JavaScript: always shown).
// - Reduce Motion: nothing is hidden or moved.
// - Items already on screen when the page wakes up are left alone (no flash).
// - Once in, it stays in: it never fades back out.
// - It reacts to the scroll position (IntersectionObserver), never to wheel or touch, so scrolling itself is untouched.
export function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const hydrated = useHydrated();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!hydrated || reduced) return;
    const el = scope.current;
    if (!el || el.getBoundingClientRect().top < window.innerHeight) return;
    animate(el, { opacity: 0, y: ENTER_OFFSET_PX }, { duration: 0 });
    return inView(el, () => {
      animate(el, { opacity: 1, y: 0 }, { ...ENTER_SPRING, delay });
    }, { amount: 0.15 });
  }, [hydrated, reduced, scope, animate, delay]);

  return (
    <div ref={scope} data-reveal="" className={className}>
      {children}
    </div>
  );
}
