import { PathSwatch } from "@/components/PathSwatch";
import type { DashBox } from "@/lib/compareDash";

// U49: three boxes above the chart (Pay now, Where it led, Projected Year 1). Each lists every picked program in the same
// order with its chart marker (color plus shape, never color alone) and one big figure. Neutral text: no ranking, no
// winner, no red or green. Boxes lift with a soft glow on hover and keyboard focus; nothing moves with Reduce Motion.
export function CompareDash({ boxes }: { boxes: DashBox[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {boxes.map((box, b) => (
        <div
          key={box.title}
          role="group"
          aria-labelledby={`dash-${b}`}
          tabIndex={0}
          className="flex flex-col gap-1 rounded-[16px] border bg-card px-4 py-2 text-card-foreground shadow-[var(--shadow-card)] transition-[transform,box-shadow] duration-150 ease-out motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-[var(--shadow-lift)] motion-safe:focus-visible:-translate-y-0.5 motion-safe:focus-visible:shadow-[var(--shadow-lift)]"
        >
          <div>
            <h3 id={`dash-${b}`} className="font-heading text-base leading-tight font-bold text-foreground">
              {box.title}
            </h3>
            {box.note && <p className="text-sm leading-tight text-muted-foreground">{box.note}</p>}
          </div>
          {/* One line per program when it fits: name (with the chart's marker) on the left, the figure on the right. */}
          <ul className="flex flex-col gap-0.5">
            {box.items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="flex min-w-0 items-center gap-1.5 self-center text-sm text-muted-foreground">
                  <PathSwatch index={item.marker} />
                  {item.name}
                </span>
                <span className="ml-auto text-right text-foreground">
                  <span className="num text-lg leading-snug font-bold">{item.value}</span>
                  {/* The box's note says it once on screen; each line keeps the whole phrase for screen readers. */}
                  {item.detail && <span className="sr-only"> {item.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
