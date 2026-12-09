"use client";

import { useSyncExternalStore } from "react";
import { readGuideOpen, writeGuideOpen } from "@/lib/adminGuide";

// U51: a short guide at the top of the admin tools (shown only after the server's role check). Open the first time;
// once closed it stays closed in this browser. Every step matches what the page and its server actions actually do.
const GUIDE_EVENT = "reroute:admin-guide";
let memory: boolean | null = null; // blocked storage: still opens and closes for this visit

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
function subscribe(notify: () => void) {
  window.addEventListener(GUIDE_EVENT, notify);
  return () => window.removeEventListener(GUIDE_EVENT, notify);
}
const isOpen = () => memory ?? readGuideOpen(storage());

export function AdminGuide() {
  const open = useSyncExternalStore(subscribe, isOpen, () => true);

  function onToggle(e: React.SyntheticEvent<HTMLDetailsElement>) {
    const next = e.currentTarget.open;
    if (next === isOpen()) return;
    memory = next;
    writeGuideOpen(storage(), next);
    window.dispatchEvent(new Event(GUIDE_EVENT));
  }

  return (
    <details open={open} onToggle={onToggle} className="rounded-xl border bg-card p-4 text-card-foreground">
      <summary className="flex min-h-11 cursor-pointer items-center font-heading text-lg font-semibold">How this works</summary>
      <ol className="mt-2 flex list-decimal flex-col gap-2 pl-6">
        <li>
          <span className="font-semibold">Check new reports.</span> Reports sent from the public form wait under Pending
          reports, oldest first.
        </li>
        <li>
          <span className="font-semibold">Approve or reject each one.</span> Approve and it counts in that program&apos;s
          numbers. Reject and it won&apos;t count.
        </li>
        <li>
          <span className="font-semibold">Keep programs current.</span> Edit a program when something changes, Confirm it
          after you check it is still running, and Retire one that has ended. Retired programs are hidden from public
          pages, and you can un-retire them.
        </li>
      </ol>
      <p className="mt-3 text-sm font-medium">
        Only approved reports count in outcome numbers. Pending and rejected reports never show on public pages.
      </p>
    </details>
  );
}
