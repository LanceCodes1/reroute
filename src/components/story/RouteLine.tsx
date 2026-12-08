"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useSyncExternalStore } from "react";
import { useHydrated } from "@/components/story/StoryScene";
import { routeDrawn } from "@/lib/story/storyMotion";
import { ROUTE_LINE } from "@/lib/story/landingTheme";

// The road as fractions of the screen: in from the bottom left, across, back, and out the top right.
function roadPath(w: number, h: number): string {
  const p = (x: number, y: number) => `${Math.round(x * w)} ${Math.round(y * h)}`;
  return `M ${p(0.08, 1.04)} C ${p(0.08, 0.78)} ${p(0.92, 0.8)} ${p(0.9, 0.56)} S ${p(0.1, 0.36)} ${p(0.12, 0.16)} S ${p(0.72, -0.04)} ${p(0.96, -0.04)}`;
}

// The screen size as "w×h" (a string, so the snapshot is stable between reads); null on the server.
function subscribeResize(notify: () => void) {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
}
function useScreenSize(): { w: number; h: number } | null {
  const key = useSyncExternalStore(subscribeResize, () => `${window.innerWidth}x${window.innerHeight}`, () => null);
  if (!key) return null;
  const [w, h] = key.split("x").map(Number);
  return { w, h };
}

// Reusable glowing route line (U37): amber into teal, drawn as the visitor scrolls the story. It sits on a sticky,
// screen-sized layer, so only one screen of SVG ever repaints (smooth on a cheap phone). Decoration only: hidden from
// screen readers and taps. Reduce Motion: the whole road, drawn and still. No JavaScript: no line (the words don't need it).
export function RouteLine() {
  const hydrated = useHydrated();
  const reduced = useReducedMotion();
  const animate = hydrated && !reduced;
  const size = useScreenSize();
  const { scrollYProgress } = useScroll();
  const drawn = useTransform(() => routeDrawn(scrollYProgress.get(), true));
  const d = size ? roadPath(size.w, size.h) : null;
  const draw = animate ? { pathLength: drawn } : undefined;

  return (
    <div data-route-line aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className="sticky top-0 h-svh w-full overflow-hidden">
        {d && size && (
          <svg width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`} className="block" fill="none">
            <defs>
              <linearGradient id="route-line-color" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0" stopColor={ROUTE_LINE.from} />
                <stop offset="1" stopColor={ROUTE_LINE.to} />
              </linearGradient>
            </defs>
            {/* Soft halo (a wide faint stroke, no blur filter: cheap to paint), then the line itself. */}
            <motion.path d={d} stroke="url(#route-line-color)" strokeOpacity={0.18} strokeWidth={16} strokeLinecap="round" style={draw} />
            <motion.path data-draw d={d} stroke="url(#route-line-color)" strokeOpacity={ROUTE_LINE.alpha} strokeWidth={3} strokeLinecap="round" style={draw} />
          </svg>
        )}
      </div>
    </div>
  );
}
