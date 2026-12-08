"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PICKS_STORAGE_KEY } from "@/lib/comparePick";
import { ariHref, tabPicksForAri } from "@/lib/ariPage";

// U39: /ari with no ids. If this tab has 2 or 3 picked programs, go to /ari?ids=… for them (so the address, the
// comparison link and sign-in all carry the ids). Otherwise show the example (children). The server and the first
// client render show the example; without JavaScript it stays the example.
const noSubscribe = () => () => {};
function readPicks(): string | null {
  try {
    return window.sessionStorage.getItem(PICKS_STORAGE_KEY);
  } catch {
    return null; // storage blocked: no picks
  }
}

export function TabPicksGate({ activeIds, children }: { activeIds: string[]; children: ReactNode }) {
  const raw = useSyncExternalStore(noSubscribe, readPicks, () => undefined);
  const picks = raw === undefined ? null : tabPicksForAri(raw, activeIds);
  const router = useRouter();
  const target = picks ? ariHref(picks) : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);

  if (target) return <p role="status" className="text-muted-foreground">Loading your programs…</p>;
  return <>{children}</>;
}
