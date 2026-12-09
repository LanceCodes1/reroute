"use client";

import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { useComparePicks } from "@/components/CompareSelection";

// A program card that shows when it is picked for Compare: outline plus a checkmark plus "Selected" (never color alone).
// The picks live in client state, so this is the one client piece; its children stay server-rendered.
export function SelectableCard({ id, children }: { id: string; children: ReactNode }) {
  const { picks } = useComparePicks();
  return (
    <Card
      as="article"
      selected={picks.includes(id)}
      // U50: the shared .lift-within (rises 2 px with the amber glow on hover and keyboard focus, a press on phones, the
      // glow only under Reduce Motion). The same for every program card.
      className="lift-within flex h-full flex-col gap-2 has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-focus has-[a:focus-visible]:outline-offset-2"
    >
      {children}
    </Card>
  );
}
