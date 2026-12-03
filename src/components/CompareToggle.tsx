"use client";

import { useComparePicks } from "@/components/CompareSelection";
import { MAX_PICKS } from "@/lib/comparePick";

// Disabled (full): the label ignores the pointer so clicks fall through to the card link.
// A real checkbox: the visible label is "Compare", the accessible name adds the program.
export function CompareToggle({ id, name }: { id: string; name: string }) {
  const { picks, toggle } = useComparePicks();
  const checked = picks.includes(id);
  const disabled = !checked && picks.length >= MAX_PICKS; // full: only picked cards stay clickable

  return (
    <label
      className={`relative z-10 flex w-fit items-center gap-2 py-1 text-sm text-foreground ${disabled ? "pointer-events-none opacity-50" : "cursor-pointer"}`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={() => toggle(id)}
        aria-label={`Compare ${name}`}
        className="size-5 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      />
      Compare
    </label>
  );
}
