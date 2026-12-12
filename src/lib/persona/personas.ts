import type { Persona } from "@/lib/persona/types";

// Lance's three personas (Dec 11), his words. No map of the app is given; each starts at the home page.
export const PERSONAS: Persona[] = [
  {
    key: "just-home",
    title: "Persona 1: just home",
    persona: "Just home 3 weeks, new to smartphones, wants a program that pays now.",
    goal: "Find two paid programs and compare 2 programs side by side.",
    viewport: { width: 390, height: 844, mobile: true },
  },
  {
    key: "navigator",
    title: "Persona 2: reentry navigator",
    persona: "Reentry navigator. Already signed in to Reroute with a navigator account.",
    goal: "Find where a program led (how people did after it), then start a flyer for a program that's missing.",
    viewport: { width: 1280, height: 800, mobile: false },
    signIn: "navigator",
  },
  {
    key: "judge",
    title: "Persona 3: Demo Day judge",
    persona: "Demo Day judge with 3 minutes.",
    goal: "Understand what Reroute does, well enough to say it in one sentence.",
    viewport: { width: 1280, height: 800, mobile: false },
    timeBudgetMs: 180_000,
  },
];
