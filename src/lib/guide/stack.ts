import { control, say, type PageGuide } from "./types";

// Build my stack (/stack): two programs, each with a start month, then the money line.
export const STACK_GUIDE: PageGuide = {
  path: "/stack",
  steps: [
    { parts: [say("Under "), control("First program"), say(", pick a program and the month you'd start.")] },
    { parts: [say("Do the same under "), control("Second program"), say(".")] },
    { parts: [say("Your first year appears below. Open "), control("See it month by month"), say(" for each month's pay.")] },
  ],
  sources: ["src/components/StackBuilder.tsx"],
  frame: { width: "max-w-5xl sm:px-6", top: "md:pt-7" },
};
