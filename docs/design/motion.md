# Reroute motion rules (Reroute 2.0, updated Dec 6, 2026)

Motion explains what changed. It never decorates, and it never harms people who are sensitive to motion.

1. **Purpose only.** Motion is for the landing route animation, the Path Builder chart reveal, smooth page changes, button feedback and Ari status changes. Nothing else.
2. **Durations** (constants in `src/lib/motion.ts`; a test keeps them inside these ranges):
   - Landing route animation: 900 to 1,200 ms, once.
   - Button hover and press: 100 to 160 ms.
   - Page transitions: 180 to 220 ms, at most 6 px of movement.
   - Path Builder chart reveal: 400 to 600 ms.
   - Ari status transitions: 150 to 250 ms.
   Easing is ease-out (`[0.16, 1, 0.3, 1]`).
3. **Transform and opacity only.** Don't animate width, height or blur.
4. **Respect Reduce Motion.** With Reduce Motion on, nothing moves: fades or instant changes only. Implemented with `MotionConfig reducedMotion="user"` in `src/components/motion-provider.tsx`, plus a CSS `prefers-reduced-motion` safety net in `src/app/globals.css`.
5. **No animated money counters.** The real number is in the HTML from the start, and it is never counted up. (Changed Dec 6: the earlier rule allowed a visual-only count-up.) Motion never implies a ranking.
6. **No loops, no parallax, no bouncing, no flashing.** (Changed Dec 6: the earlier rule let the landing hero loop gently.)
7. **A disabled control has no motion at all**, and a reason shown next to it.

## What changed on Dec 6 (Lance approved)
- Page enter 250 ms and 8 px became 200 ms and 6 px.
- The hero limit (800 ms) became the landing route animation (900 to 1,200 ms, once).
- The chart reveal and Ari status ranges are new.
- The count-up and the looping hero are no longer allowed.
- `PathChart.tsx` takes its timings from `lib/pathChart/revealTiming.ts` (U35, Dec 7): the whole reveal, every path included, ends within 600 ms (0.59 s with 3 paths); Reduce Motion is instant.

## Sources
- WCAG 2.3.3 Animation from Interactions
- WCAG technique C39 (CSS `prefers-reduced-motion`)
- motion.dev `MotionConfig` docs
