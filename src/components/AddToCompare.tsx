"use client";

import { Check, Plus } from "lucide-react";
import { useComparePicks } from "@/components/CompareSelection";
import { Button } from "@/components/ui/button";
import { MAX_PICKS } from "@/lib/comparePick";

// U36: the program page's compare control. Same picks and bar as the Programs page. The label carries the state
// (no aria-pressed, so it never says two things): picked = a check and "Remove from compare". Full = off, reason beside.
export function AddToCompare({ id }: { id: string }) {
  const { picks, toggle } = useComparePicks();
  const picked = picks.includes(id);
  const full = !picked && picks.length >= MAX_PICKS;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {/* Hallmark fixes (Lance, Dec 11): the program page's one main (amber) button; once picked (or full) it's outlined. */}
      <Button
        type="button"
        variant={picked || full ? "outline" : "default"}
        size="action"
        aria-describedby={full ? "add-to-compare-full" : undefined}
        disabled={full}
        onClick={() => toggle(id)}
      >
        {picked ? <Check aria-hidden="true" strokeWidth={3} /> : <Plus aria-hidden="true" />}
        {picked ? "Remove from compare" : "Add to compare"}
      </Button>
      {full && (
        <p id="add-to-compare-full" className="text-sm text-muted-foreground">
          You&apos;ve picked 3. Remove one to add this program.
        </p>
      )}
    </div>
  );
}
