import type { ReactNode } from "react";
import { PathSwatch, pathColor } from "@/components/PathSwatch";
import { PercentTip } from "@/components/PercentTip";
import { cn } from "@/lib/utils";
import type { DashBox, DashItem } from "@/lib/compareDash";

// R2: one small person per counted report, filled in the program's chart color for "got a job within 90 days", an
// outline otherwise. Filled vs outline (not color) carries the meaning; the words "X of Y" say it for screen readers.
function People({ people, marker }: { people: NonNullable<DashItem["people"]>; marker: number }) {
  const color = pathColor(marker);
  return (
    <span aria-hidden="true" data-people className="flex max-w-[9.5rem] flex-wrap justify-end gap-x-0.5 gap-y-px">
      {Array.from({ length: people.total }, (_, k) => {
        const filled = k < people.filled;
        return (
          <svg key={k} width="9" height="12" viewBox="0 0 12 16" data-filled={filled} className="shrink-0">
            <path
              data-graphic
              d="M6 1.25a2.75 2.75 0 1 1 0 5.5a2.75 2.75 0 1 1 0-5.5ZM1.25 15.25v-2.25a4.75 4.75 0 0 1 9.5 0v2.25Z"
              fill={filled ? color : "none"}
              stroke={color}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
        );
      })}
    </span>
  );
}

function MaybePercentTip({ item, children }: { item: DashItem; children: ReactNode }) {
  if (!item.share) return <>{children}</>;
  return (
    <PercentTip value={item.value} count={item.share.count} total={item.share.total}>
      {children}
    </PercentTip>
  );
}

// U49: three boxes above the chart (Pay now, Where it led, Projected Year 1). Each lists every picked program in the same
// order with its chart marker (color plus shape, never color alone) and one big figure. Neutral text: no ranking, no
// winner, no red-for-bad or green-for-good (path 3 is teal-green only as its identity color, R3). Boxes lift with a soft glow on hover and keyboard focus; nothing moves with Reduce Motion.
export function CompareDash({ boxes }: { boxes: DashBox[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {boxes.map((box, b) => (
        <div
          key={box.title}
          role="group"
          aria-labelledby={`dash-${b}`}
          // Lance, Dec 10: Where it led is not a tab stop itself; its figures are (the percent tips), so focus lands on them.
          tabIndex={box.title === "Where it led" ? undefined : 0}
          className="flex flex-col gap-1 rounded-[16px] border bg-card px-4 py-2 text-card-foreground shadow-[var(--shadow-card)] transition-[translate,box-shadow] duration-150 ease-out motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-[var(--shadow-lift)] motion-safe:focus-visible:-translate-y-0.5 motion-safe:focus-visible:shadow-[var(--shadow-lift)]"
        >
          <div>
            <h3 id={`dash-${b}`} className="font-heading text-base leading-tight font-bold text-foreground">
              {box.title}
            </h3>
            {box.note && <p className="text-sm leading-tight text-muted-foreground">{box.note}</p>}
          </div>
          {/* One line per program when it fits: name (with the chart's marker) on the left, the figure on the right. */}
          {/* Hallmark fixes (Lance, Dec 11): no gap between rows; the "X of Y" figures are 44 px tall themselves. */}
          <ul className="flex flex-col">
            {box.items.map((item) => (
              // With a people row, the name wraps in its own column so the figure and people stay beside it (saves a line).
              <li key={item.id} className={cn("flex items-baseline justify-between gap-x-3", item.people ? "flex-nowrap" : "flex-wrap")}>
                <span className="flex min-w-0 items-center gap-1.5 self-center text-sm text-muted-foreground">
                  <PathSwatch index={item.marker} />
                  {item.name}
                </span>
                <span className="ml-auto flex shrink-0 flex-col items-end text-right text-foreground">
                  {/* Dec 10: Where it led's figure and people show "X of Y · about N%" on hover, tap or focus. */}
                  <MaybePercentTip item={item}>
                    <span>
                      <span className="num text-lg leading-snug font-bold">{item.value}</span>
                      {/* The box's note says it once on screen; each line keeps the whole phrase for screen readers. */}
                      {item.detail && <span className="sr-only"> {item.detail}</span>}
                    </span>
                    {item.people && <People people={item.people} marker={item.marker} />}
                  </MaybePercentTip>
                </span>
              </li>
            ))}
          </ul>
          {box.legend && <p className="text-sm leading-tight text-muted-foreground">{box.legend}</p>}
        </div>
      ))}
    </div>
  );
}
