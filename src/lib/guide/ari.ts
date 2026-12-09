import { control, say, type PageGuide } from "./types";

// Ask Ari (/ari): Ari explains, the visitor decides. Signed in: Ask Ari. Signed out: the quick summary.
export const ARI_GUIDE: PageGuide = {
  path: "/ari",
  steps: [
    { parts: [say("Ari explains the programs listed here. It won't pick one for you.")] },
    { parts: [say("Signed in: answer the quick questions if you like, type your question, then tap "), control("Ask Ari"), say(".")] },
    { parts: [say("No account: answer the quick questions if you like, then tap "), control("Get my quick summary"), say(".")] },
  ],
  sources: ["src/components/AskAriPanel.tsx", "src/lib/ariInvite.ts", "src/app/ari/page.tsx"],
  empty: {
    whenMissing: "#ari-panel-title",
    steps: [
      { parts: [say("No programs picked yet.")] },
      { parts: [say("Tap "), control("Choose programs"), say(", check Compare on 2 or 3, then tap Compare →.")] },
    ],
  },
  frame: { width: "max-w-2xl", top: "md:pt-5" },
};
