import { control, say, type PageGuide } from "./types";

// Browse (/programs): pick 2 or 3, then the Compare button. The name opens a program's own page.
export const BROWSE_GUIDE: PageGuide = {
  path: "/programs",
  steps: [
    { parts: [say("Check "), control("Compare"), say(" on 2 or 3 programs you want to look at.")] },
    { parts: [say("Tap "), control("Compare →"), say(" at the bottom of the screen to see them side by side.")] },
    { parts: [say("Tap a program's name to read all about it.")] },
  ],
  sources: ["src/components/CompareToggle.tsx", "src/components/CompareBar.tsx"],
  frame: { width: "max-w-5xl sm:px-6", top: "md:pt-7" },
};
