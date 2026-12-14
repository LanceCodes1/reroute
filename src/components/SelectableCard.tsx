"use client";

import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { useComparePicks } from "@/components/CompareSelection";

// Rest shadow (--shadow-card feeds the Card's own shadow) and a softer hover glow (--shadow-lift feeds .lift-within), set
// on program cards only. Written out so Tailwind sees every class.
const CARD_GLOW = [
  "[--shadow-card:0_1px_2px_rgb(16_24_32/0.06),0_8px_22px_-10px_rgb(0_121_111/0.38)]",
  "dark:[--shadow-card:0_1px_2px_rgb(0_0_0/0.3),0_8px_24px_-10px_rgb(255_191_71/0.3)]",
  "[--shadow-lift:0_6px_16px_-8px_rgb(16_24_32/0.22),0_0_0_1px_rgb(153_80_0/0.15),0_0_18px_-6px_rgb(255_191_71/0.35)]",
  "dark:[--shadow-lift:0_10px_22px_-10px_rgb(0_0_0/0.35),0_0_0_1px_rgb(255_191_71/0.3),0_0_24px_-6px_rgb(255_191_71/0.3)]",
].join(" ");

// A program card that shows when it is picked for Compare: outline plus a checkmark plus "Selected" (never color alone).
// The picks live in client state, so this is the one client piece; its children stay server-rendered.
export function SelectableCard({ id, children }: { id: string; children: ReactNode }) {
  const { picks } = useComparePicks();
  return (
    <Card
      as="article"
      selected={picks.includes(id)}
      // U50: the shared .lift-within (rises 2 px on hover and keyboard focus, a press on phones, no movement under Reduce
      // Motion), plus the shared faint tint on hover (Lance, Dec 14). Round 2 (Lance, Dec 8): at rest every program card wears the same soft colored shadow (teal in light,
      // amber in dark), and its hover glow is a lighter version of the landing's, so Browse stays calmer than the landing.
      className={`lift-within hover:bg-muted flex h-full flex-col gap-2 has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-focus has-[a:focus-visible]:outline-offset-2 ${CARD_GLOW}`}
    >
      {children}
    </Card>
  );
}
