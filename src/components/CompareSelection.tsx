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
let memory: string | null = null; // used when storage is blocked or won't save, so picking still works on this page
let useMemory = false;
function rawPicks(): string | null {
  if (useMemory) return memory;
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
    useMemory = true; // storage won't save: keep picks for this page only
  }
  window.dispatchEvent(new Event(PICKS_EVENT));
}

// Holds the picks (client state only) and keeps the page's last item clear of the fixed bar. `activeIds` (from the
// server) drops picks for programs that were retired or no longer exist, so they can't fill the 3 slots.
export function CompareSelection({ activeIds, children }: { activeIds: string[]; children: ReactNode }) {
  const current = (raw: string | null) => parsePicks(raw).filter((id) => activeIds.includes(id));
  const picks = current(useSyncExternalStore(subscribe, rawPicks, () => null));

  return (
    <PicksContext.Provider value={{ picks, toggle: (id) => save(togglePick(current(rawPicks()), id)), clear: () => save([]) }}>
      <div className={picks.length > 0 ? "pb-28" : undefined}>{children}</div>
    </PicksContext.Provider>
  );
}
