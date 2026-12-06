"use client";

import { useEffect, useId, useRef } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";

// The dashed road between the cards. It is fully drawn in the server HTML; Motion only re-draws it once, after load,
// when it starts off-screen and scrolls into view. Reduce Motion (or already in view) leaves it fully drawn.
export function RoadLine() {
  const ref = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();
  const pathLength = useMotionValue(1);
  const maskId = `road-${useId().replace(/:/g, "")}`;

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return;
    if (el.getBoundingClientRect().top <= window.innerHeight) return; // already visible: keep it drawn
    pathLength.set(0);
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        animate(pathLength, 1, { duration: 1.2, ease: "easeOut" });
        watcher.disconnect();
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    watcher.observe(el);
    return () => {
      watcher.disconnect();
      pathLength.set(1); // never leave a half-drawn line behind
    };
  }, [reduce, pathLength]);

  return (
    <svg
      ref={ref}
      aria-hidden
      viewBox="0 0 1000 4"
      preserveAspectRatio="none"
      className="pointer-events-none absolute top-5 left-[16.6667%] hidden h-1 w-[66.6667%] text-muted-foreground/60 md:block"
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="4">
          <motion.line x1="0" y1="2" x2="1000" y2="2" stroke="white" strokeWidth="4" style={{ pathLength }} />
        </mask>
      </defs>
      <line x1="0" y1="2" x2="1000" y2="2" stroke="currentColor" strokeWidth="3" strokeDasharray="14 12" mask={`url(#${maskId})`} />
    </svg>
  );
}
