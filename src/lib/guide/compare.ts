import { control, say, type PageGuide } from "./types";

// Compare (/compare): the chart, Ask Ari about these, and the folded details.
export const COMPARE_GUIDE: PageGuide = {
  path: "/compare",
  steps: [
    { parts: [say("The "), control("Path Builder"), say(" chart shows each program's projected pay over time.")] },
    { parts: [say("Tap "), control("Ask Ari about these"), say(" to hear the trade-offs in plain words.")] },
    { parts: [say("Open "), control("Program details: pay, length, who verified"), say(" for pay, where it led and effort.")] },
  ],
  sources: ["src/components/CompareView.tsx", "src/components/PathBuilder.tsx"],
  empty: {
    whenMissing: "#comparing-title",
    steps: [
      { parts: [say("No programs picked yet.")] },
      { parts: [say("Tap "), control("Choose programs"), say(", check Compare on 2 or 3, then tap Compare →.")] },
    ],
  },
  frame: { width: "max-w-5xl", top: "md:pt-5" },
};
