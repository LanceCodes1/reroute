"use client";

import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useCallback, useRef, useSyncExternalStore } from "react";
import { Reveal } from "@/components/story/Reveal";
import { useHydrated } from "@/components/story/StoryScene";
import { PHONE_ROAD, ROAD_STOPS, WIDE_ROAD, litCount, roadDrawn, type Road as RoadShape } from "@/lib/story/roadGeometry";

const AMBER = "#FFBF47";
const WIDE_QUERY = "(min-width: 48rem)"; // Tailwind md (rem, so it follows the browser font size): the winding road

function subscribeWide(notify: () => void) {
  const m = window.matchMedia(WIDE_QUERY);
  m.addEventListener("change", notify);
  return () => m.removeEventListener("change", notify);
}

// How many stops are lit, re-rendering only when that number changes (not every scroll frame).
function useLit(drawn: MotionValue<number>, road: RoadShape, animate: boolean): number {
  const all = ROAD_STOPS.length;
  const subscribe = useCallback((notify: () => void) => drawn.on("change", notify), [drawn]);
  return useSyncExternalStore(
    subscribe,
    () => (animate ? litCount(drawn.get(), road) : all),
    () => all,
  );
}

// One layout's line: a faint full track (the road is always visible), the thick amber line drawn over it, and a
// marker at each stop: a hollow ring, filled in when lit (shape, not color alone). Decoration: the links carry the meaning.
function RoadSvg({ road, drawn, animate, lit, className }: { road: RoadShape; drawn: MotionValue<number>; animate: boolean; lit: number; className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={road.viewBox}
      width={road.width}
      height={road.height}
      fill="none"
      className={`pointer-events-none absolute top-0 ${className}`}
    >
      <path d={road.d} stroke={AMBER} strokeOpacity={0.18} strokeWidth={10} strokeLinecap="round" />
      <motion.path data-road-line d={road.d} stroke={AMBER} strokeWidth={10} strokeLinecap="round" style={animate ? { pathLength: drawn } : undefined} />
      {road.stops.map((s, i) => (
        <g key={i}>
          <circle cx={s.x} cy={s.y} r={13} fill="var(--background)" stroke={AMBER} strokeWidth={4} />
          <circle cx={s.x} cy={s.y} r={8} fill={AMBER} className="transition-opacity duration-200" style={{ opacity: i < lit ? 1 : 0 }} />
        </g>
      ))}
    </svg>
  );
}

// Grid placement on wide screens: stops alternate left and right of the middle column, one per row.
const WIDE_PLACE = ["md:col-start-1 md:row-start-1 md:justify-end md:pr-6", "md:col-start-3 md:row-start-2 md:pl-6", "md:col-start-1 md:row-start-3 md:justify-end md:pr-6", "md:col-start-3 md:row-start-4 md:pl-6"];

// Rows are a minimum height (they grow with larger text instead of overlapping); the line's fixed viewBox matches the
// default row heights. U41 item 1: THE ROAD. One thick amber line through four stops, drawn as you scroll (scrolling up pulls it back);
// each stop lights when the line arrives. Every stop is a working link from the start, lit or not. The first HTML has
// the whole line drawn and every stop lit (no JavaScript, Reduce Motion); fixed viewBoxes, nothing measured.
export function Road() {
  const ref = useRef<HTMLDivElement>(null);
  const hydrated = useHydrated();
  const reduced = useReducedMotion();
  const animate = hydrated && !reduced;
  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE_QUERY).matches, () => false);
  const road = wide ? WIDE_ROAD : PHONE_ROAD;
  // 0 when the road's top is 85% down the screen, 1 when its bottom reaches the middle.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.5"] });
  const drawn = useTransform(() => roadDrawn(scrollYProgress.get(), true));
  const lit = useLit(drawn, road, animate);

  return (
    <div data-road="" ref={ref} className="relative">
      <RoadSvg road={PHONE_ROAD} drawn={drawn} animate={animate} lit={lit} className="left-0 md:hidden" />
      <RoadSvg road={WIDE_ROAD} drawn={drawn} animate={animate} lit={lit} className="left-1/2 hidden -translate-x-1/2 md:block" />
      <ol className="relative flex flex-col md:grid md:grid-cols-[minmax(0,1fr)_200px_minmax(0,1fr)] md:grid-rows-[repeat(4,minmax(130px,auto))]">
        {ROAD_STOPS.map((stop, i) => {
          const on = i < lit;
          return (
            <li key={stop.key} className={`flex min-h-[112px] items-center pl-14 md:min-h-0 md:pl-0 ${WIDE_PLACE[i]}`}>
              {/* U41 rework: each stop slides in and settles with a small spring as it enters. */}
              <Reveal className="w-full max-w-[340px]">
                <Link
                  href={stop.href}
                  data-lit={String(on)}
                  className="lift flex min-h-11 w-full items-center gap-3 rounded-[20px] border bg-card px-4 py-3 text-card-foreground shadow-[var(--shadow-card)]"
                >
                  {/* Lit = the ring fills in (a shape change), not just a color. */}
                  <span data-stop-mark aria-hidden="true" className="relative flex size-8 shrink-0 items-center justify-center">
                    <span data-stop-ring className="absolute inset-0 rounded-full border-2 border-solid border-action" />
                    <span className="num relative text-sm font-bold text-foreground">{i + 1}</span>
                    <span
                      data-stop-fill
                      className="absolute inset-0 flex items-center justify-center rounded-full bg-action transition-opacity duration-200"
                      style={{ opacity: on ? 1 : 0 }}
                    >
                      <span className="num text-sm font-bold text-action-foreground">{i + 1}</span>
                    </span>
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="font-heading text-lg leading-6 font-bold text-primary">{stop.label}</span>{" "}
                    <span className="text-foreground/85">{stop.text}</span>
                  </span>
                </Link>
              </Reveal>
            </li>
          );
        })}
      </ol>
      <span data-road-end hidden />
    </div>
  );
}
