"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { togglePick } from "@/lib/comparePick";

interface ComparePicks {
  picks: string[]; // program ids in the order picked
  toggle: (id: string) => void;
  clear: () => void;
}

const PicksContext = createContext<ComparePicks | null>(null);

export function useComparePicks(): ComparePicks {
  const value = useContext(PicksContext);
  if (!value) throw new Error("useComparePicks must be used inside <CompareSelection>.");
  return value;
}

// Holds the picks for the list (client state only) and keeps the last card clear of the fixed bar.
export function CompareSelection({ children }: { children: ReactNode }) {
  const [picks, setPicks] = useState<string[]>([]);

  return (
    <PicksContext.Provider
      value={{ picks, toggle: (id) => setPicks((current) => togglePick(current, id)), clear: () => setPicks([]) }}
    >
      <div className={picks.length > 0 ? "pb-28" : undefined}>{children}</div>
    </PicksContext.Provider>
  );
}
