"use client";

import Link from "next/link";
import { inView, motion, useAnimate, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useEffect } from "react";
import { ENTER_OFFSET_PX, ENTER_SPRING } from "@/components/story/Reveal";
import { useHydrated } from "@/components/story/StoryScene";
import { payDisplay } from "@/lib/payDisplay";
import type { ProgramCard } from "@/lib/toProgramCard";

const DRIFT_PX = 14; // how far a flyer drifts as it crosses the screen: gentle
const POP = { type: "spring", stiffness: 420, damping: 18 } as const;
const SETTLE = { type: "spring", stiffness: 260, damping: 24 } as const;

function Outcome({ outcome }: { outcome: ProgramCard["outcome"] }) {
  if (outcome.kind === "shown") return <>{outcome.jobCount} of {outcome.knownCount} got a job within 90 days of leaving</>;
  return <>{outcome.kind === "hidden" ? "Not enough reports yet" : "Outcome data unavailable"}</>;
}

// U41: two flyers side by side. Both get the same size, colors and timing (no winner):
// 1. The flyers slide in and settle with a spring.
// 2. Both pay tags pop in at the same moment.
// 3. Then where each one led.
// They drift gently with scroll, smoothed by Motion's spring (the page's scroll is never touched). The first HTML,
// no JavaScript and Reduce Motion: everything shown and still. The numbers come from landingPreview.
export function Flyers({ cards }: { cards: ProgramCard[] }) {
  const [scope, animate] = useAnimate<HTMLUListElement>();
  const hydrated = useHydrated();
  const reduced = useReducedMotion();
  const moving = hydrated && !reduced;

  const { scrollYProgress } = useScroll({ target: scope, offset: ["start end", "end start"] });
  const drift = useSpring(useTransform(scrollYProgress, [0, 1], [DRIFT_PX, -DRIFT_PX]), { stiffness: 120, damping: 28 });

  useEffect(() => {
    if (!moving) return;
    const root = scope.current;
    // Already on screen when the page wakes up: leave it as it is (no flash).
    if (!root || root.getBoundingClientRect().top < window.innerHeight) return;
    const flyers = root.querySelectorAll("[data-reveal]");
    const pays = root.querySelectorAll('[data-flyer-part="pay"]');
    const leds = root.querySelectorAll('[data-flyer-part="led"]');
    animate(flyers, { opacity: 0, y: ENTER_OFFSET_PX }, { duration: 0 });
    animate(pays, { opacity: 0, scale: 0.85 }, { duration: 0 });
    animate(leds, { opacity: 0, y: 8 }, { duration: 0 });
    return inView(root, () => {
      animate([
        [flyers, { opacity: 1, y: 0 }, ENTER_SPRING],
        [pays, { opacity: 1, scale: 1 }, { ...POP, at: "-0.25" }],
        [leds, { opacity: 1, y: 0 }, { ...SETTLE, at: "+0.1" }],
      ]);
    }, { amount: 0.3 });
  }, [moving, scope, animate]);

  return (
    <ul ref={scope} className="grid gap-4 sm:grid-cols-2">
      {cards.map((card) => {
        const pay = payDisplay(card.payText);
        return (
          <li key={card.id} className="flex">
            <div data-reveal="" className="flex w-full">
              <motion.div data-drift="" className="flex w-full" style={moving ? { y: drift } : undefined}>
                <Link
                  href={`/programs/${card.id}`}
                  className="lift relative flex w-full flex-col gap-3 rounded-[20px] border bg-card p-5 pt-7 text-card-foreground shadow-[var(--shadow-card)] md:p-6 md:pt-8"
                >
                  {/* A pin at the top, so it reads as a flyer on a board. */}
                  <span aria-hidden="true" className="absolute top-3 left-1/2 size-3 -translate-x-1/2 rounded-full bg-action ring-4 ring-background" />
                  <span className="text-sm text-muted-foreground">{card.orgName}</span>
                  <h3 className="font-heading text-2xl leading-tight font-bold text-primary">{card.name}</h3>
                  <span className="flex flex-col items-start gap-1">
                    <span data-flyer-part="pay" data-flyer={card.id} className="num inline-block rounded-lg bg-action px-3 py-1.5 text-xl font-bold text-action-foreground">
                      {pay.figure}
                    </span>{" "}
                    {/* Always present (empty when there's no note), so both flyers have exactly the same parts. */}
                    <span className="text-sm text-muted-foreground">{pay.note ?? ""}</span>
                  </span>
                  <span data-flyer-part="led" data-flyer={card.id} className="flex flex-col gap-0.5">
                    <span className="text-sm text-muted-foreground">Where it led</span>{" "}
                    <span className="font-medium text-foreground">
                      <Outcome outcome={card.outcome} />
                    </span>
                  </span>
                </Link>
              </motion.div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
