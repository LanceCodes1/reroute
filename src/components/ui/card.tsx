import type { ElementType, HTMLAttributes } from "react";
import { Check } from "lucide-react";
import { cn } from "cn";
import { SELECTED_RING } from "@/lib/selectedLook";

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: ElementType;
  // Selected = a 2 px outline plus a checkmark plus the word "Selected" for screen readers; never color alone.
  selected?: boolean;
};

// Reroute 2.0 card: 20 px radius, generous padding, hairline border plus a soft shadow. Do not nest buttons or links
// inside a card you also make clickable as a whole; keep the existing separate-control pattern instead.
export function Card({ as: Tag = "div", selected = false, className, children, ...props }: CardProps) {
  return (
    <Tag
      data-selected={selected ? "true" : undefined}
      className={cn(
        "relative rounded-[20px] border bg-card p-5 text-card-foreground shadow-[var(--shadow-card)] md:p-6",
        selected && SELECTED_RING,
        className,
      )}
      {...props}
    >
      {selected && (
        <>
          <span
            aria-hidden="true"
            className="absolute top-3 right-3 flex size-6 items-center justify-center rounded-full bg-foreground text-background"
          >
            <Check className="size-4" strokeWidth={3} />
          </span>
          <span className="sr-only">Selected</span>
        </>
      )}
      {children}
    </Tag>
  );
}
