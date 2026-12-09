"use client";

import { useComparePicks } from "@/components/CompareSelection";
import { MAX_PICKS } from "@/lib/comparePick";

// Disabled (full): a click on it does nothing (Round 2: it used to fall through to the card's link). The bar says why.
// A real checkbox: the visible label is "Compare", the accessible name adds the program.
export function CompareToggle({ id, name }: { id: string; name: string }) {
  const { picks, toggle } = useComparePicks();
  const checked = picks.includes(id);
  const disabled = !checked && picks.length >= MAX_PICKS; // full: only picked cards stay clickable

  return (
    <label
      className={`flex min-h-11 w-fit items-center gap-2 py-1 text-base text-foreground ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={() => toggle(id)}
        aria-label={`Compare ${name}`}
        className="size-5 accent-primary"
      />
      Compare
    </label>
  );
}
