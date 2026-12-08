"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, useSyncExternalStore } from "react";
import { sceneStyle } from "@/lib/story/storyMotion";

const noSubscribe = () => () => {};
// False on the server and in the first browser render, true after hydration: effects never touch the first HTML,
// so every word is readable without JavaScript.
export function useHydrated(): boolean {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}

// Reusable full-screen scene (U37). As you scroll, it fades and slides in, then out as the next one comes in, like slides.
// Transform and opacity only. Reduce Motion or no JavaScript: always fully shown, still. The scroll snap lives in CSS
// (.story-scene, globals.css).
export function StoryScene({
  name,
  labelledBy,
  className = "",
  contentClassName = "",
  fill = "screen",
  backdrop,
  children,
}: {
  name: string;
  labelledBy: string;
  className?: string;
  contentClassName?: string;
  fill?: "screen" | "below-header"; // a full screen, or a full screen minus the 4rem top bar (the first scene)
  backdrop?: React.ReactNode; // stays put while the words move (for example the hero art)
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const hydrated = useHydrated();
  const reduced = useReducedMotion();
  const animate = hydrated && !reduced;
  // enter: 0 → 1 while the scene's top rises from the bottom of the screen to 30% down; exit: 0 → 1 as its end leaves the top.
  const { scrollYProgress: enter } = useScroll({ target: ref, offset: ["start end", "start 0.3"] });
  const { scrollYProgress: exit } = useScroll({ target: ref, offset: ["end 0.7", "end start"] });
  const opacity = useTransform(() => sceneStyle(enter.get(), exit.get(), true).opacity);
  const y = useTransform(() => sceneStyle(enter.get(), exit.get(), true).y);

  return (
    <section
      data-scene={name}
      ref={ref}
      aria-labelledby={labelledBy}
      className={`story-scene relative isolate flex ${fill === "screen" ? "min-h-svh" : "min-h-[calc(100svh-4rem)]"} flex-col justify-center px-4 py-16 sm:px-6 ${className}`}
    >
      {backdrop}
      {/* While animating, its own layer: moving it never repaints the words or the blurred scrim (cheap phones). */}
      <motion.div data-scene-content style={animate ? { opacity, y } : undefined} className={`mx-auto w-full ${animate ? "will-change-[transform,opacity]" : ""} ${contentClassName}`}>
        {children}
      </motion.div>
    </section>
  );
}
