export type MotionMode = "pending" | "static" | "animate";

// Before mount (server render and hydration) the chart is "pending": identical markup on both, so no
// hydration mismatch. CSS hides pending marks only when motion is allowed, so reduced-motion users see the
// final chart from the first paint. After mount: reduced motion → static, otherwise animate.
export function motionMode(mounted: boolean, reduce: boolean | null): MotionMode {
  if (!mounted) return "pending";
  return reduce === true ? "static" : "animate";
}
