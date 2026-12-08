"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { PICKS_STORAGE_KEY, parsePicks, serializePicks, togglePick } from "@/lib/comparePick";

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

// U36: picks live in this tab's sessionStorage, so the Programs page and a program page share them (ids only, gone when
// the tab closes). useSyncExternalStore keeps the server and first client render equal (no picks).
const PICKS_EVENT = "reroute:compare-picks";
function session(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}
let memory: string | null = null; // used when storage is blocked, so picking still works on this page
function rawPicks(): string | null {
  try {
    const store = session();
    return store ? store.getItem(PICKS_STORAGE_KEY) : memory;
  } catch {
    return memory;
  }
}
function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(PICKS_EVENT, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(PICKS_EVENT, notify);
  };
}
function save(ids: string[]) {
  memory = serializePicks(ids);
  try {
    session()?.setItem(PICKS_STORAGE_KEY, serializePicks(ids));
  } catch {
    // storage blocked: picks can't be kept; nothing else breaks
  }
  window.dispatchEvent(new Event(PICKS_EVENT));
}

// Holds the picks (client state only) and keeps the page's last item clear of the fixed bar.
export function CompareSelection({ children }: { children: ReactNode }) {
  const picks = parsePicks(useSyncExternalStore(subscribe, rawPicks, () => null));

  return (
    <PicksContext.Provider value={{ picks, toggle: (id) => save(togglePick(parsePicks(rawPicks()), id)), clear: () => save([]) }}>
      <div className={picks.length > 0 ? "pb-28" : undefined}>{children}</div>
    </PicksContext.Provider>
  );
}
