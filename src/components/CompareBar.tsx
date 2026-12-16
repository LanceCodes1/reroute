"use client";

import Link from "next/link";
import { useComparePicks } from "@/components/CompareSelection";
import { Button, buttonVariants } from "@/components/ui/button";
import { MAX_PICKS, buildCompareHref } from "@/lib/comparePick";
import { cn } from "@/lib/utils";

// Words per the C2 spec; the bar only exists once something is picked.
function statusText(count: number): string {
  if (count === 1) return "1 picked — pick 1 or 2 more";
  if (count >= MAX_PICKS) return `${count} picked (max)`;
  return `${count} picked`;
}

export function CompareBar() {
  const { picks, clear } = useComparePicks();
  if (picks.length === 0) return null;

  return (
    <div data-compare-bar className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 border-t bg-card py-3 text-card-foreground md:bottom-0 md:z-10">
      {/* Same container as the page (max-w-5xl, px-4), so the bar lines up with the list. */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4">
        <p aria-live="polite" className="font-medium text-foreground">
          {statusText(picks.length)}
        </p>
        {/* Round 2: Clear and Compare sit side by side. With 2 or 3 picked, Compare is the big 52 px button with a soft
            amber glow (none under Reduce Motion), so it is easy to find. It is the only thing here that goes to Compare. */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={clear}
            className="inline-flex min-h-11 items-center px-1 text-sm text-primary underline-offset-4 hover:underline focus-visible:underline"
          >
            Clear
          </button>
          {picks.length >= 2 ? (
            <Link
              href={buildCompareHref(picks)}
              className={cn(
                buttonVariants({ size: "action" }),
                "motion-safe:shadow-[0_2px_0_rgb(16_24_32/0.18),0_0_0_1px_rgb(153_80_0/0.25),0_0_22px_-2px_rgb(255_191_71/0.75)] motion-safe:hover:shadow-[0_4px_0_rgb(16_24_32/0.16),0_0_0_1px_rgb(153_80_0/0.25),0_0_26px_-2px_rgb(255_191_71/0.8)]",
              )}
            >
              Compare →
            </Link>
          ) : (
            <Button size="action" disabled>
              Compare →
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
