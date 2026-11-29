# Reroute motion rules

Motion explains what changed. It never decorates, and it never harms people who are sensitive to motion.

1. **Purpose only.** Motion is for route lines on the landing page, the evidence reveal on compare, and smooth page changes. No decorative motion.
2. **Durations and easing.** Fast 150ms for tap and hover. Base 250ms for panels and pages. Hero 800ms at most, for the landing hero and the evidence reveal. Use ease-out (`[0.16, 1, 0.3, 1]`).
3. **Transform and opacity only.** Animate `transform` and `opacity`, which stay smooth on cheap phones. Don't animate width, height, or blur.
4. **Respect Reduce Motion.** With Reduce Motion on, nothing moves. Only fades or instant changes. Implemented with `MotionConfig reducedMotion="user"` in `src/components/motion-provider.tsx`, plus a CSS `prefers-reduced-motion` safety net in `src/app/globals.css`.
5. **The real number is always in the HTML from the start.** A count-up is visual only. Screen readers and Reduce Motion users get the true value immediately. Motion never implies a ranking.
6. **No looping animation inside the app.** The landing hero may loop gently, but it pauses off screen and under Reduce Motion.

Constants live in `src/lib/motion.ts`.

## Sources
- WCAG 2.3.3 Animation from Interactions
- WCAG technique C39 (CSS `prefers-reduced-motion`)
- motion.dev `MotionConfig` docs
