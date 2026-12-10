import { control, say, type PageGuide } from "./types";

// Admin · Navigator (/navigator), Lance, Dec 9: Flyer Drop in three steps. Visitors (signed out, no navigator role, or
// Flyer Drop off) don't see the flyer card, so they get steps that only name what is on their page.
export const NAVIGATOR_GUIDE: PageGuide = {
  path: "/navigator",
  steps: [
    { parts: [say("Tap "), control("Add from a flyer"), say(" and take or upload a photo.")] },
    { parts: [say("Check every field Reroute filled in. Blank means the flyer didn't say.")] },
    { parts: [say("Press "), control("Add program"), say(" only when it's right; nothing counts until you do.")] },
  ],
  sources: ["src/components/FlyerDropCard.tsx", "src/app/navigator/page.tsx", "src/app/navigator/programs/new/page.tsx"],
  empty: {
    whenMissing: "[data-flyer-card]",
    steps: [
      { parts: [say("Navigators: tap "), control("Sign in"), say(" with your navigator account.")] },
      { parts: [say("Signed in, you can add programs from a flyer photo or by hand, and approve reports.")] },
    ],
  },
  frame: { width: "max-w-3xl sm:px-6", top: "md:pt-7" },
};
