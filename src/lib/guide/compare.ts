import { control, say, type PageGuide } from "./types";

// Compare (/compare): the chart, Ask Ari about these, and the folded details.
export const COMPARE_GUIDE: PageGuide = {
  path: "/compare",
  steps: [
    { parts: [say("The "), control("Path Builder"), say(" chart shows each program's projected pay over time.")] },
    { parts: [say("Tap "), control("Ask Ari about these"), say(" to hear the trade-offs in plain words.")] },
    { parts: [say("Open "), control("See all the details"), say(" for pay, where it led and effort.")] },
  ],
  sources: ["src/components/CompareView.tsx", "src/components/PathBuilder.tsx"],
  frame: { width: "max-w-5xl", top: "md:pt-5" },
};
