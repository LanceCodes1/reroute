import { control, say, type PageGuide } from "./types";

// Sample routes (/routes): one road at a time, its turning points, and all three side by side.
export const ROUTES_GUIDE: PageGuide = {
  path: "/routes",
  steps: [
    { parts: [say("Pick a road at the top, like "), control("Short-term income"), say(".")] },
    { parts: [say("Tap a card under "), control("Turning points"), say(" to see what changed that month.")] },
    { parts: [control("All three side by side"), say(" shows each road's first year at a glance.")] },
  ],
  sources: ["src/components/RoutesView.tsx", "src/lib/routes/displayNames.ts"],
  frame: { width: "max-w-5xl sm:px-6", top: "md:pt-8" },
};
