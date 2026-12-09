import { PathSwatch } from "@/components/PathSwatch";
import type { CountsSource as Source } from "@/lib/compareDash";

// Release 2: right under the chart, always open: who approved or verified the reports behind the counts, each program's
// most recent exit, and that unknown answers aren't counted as no. Words only; the counts themselves stay in the boxes.
export function CountsSource({ source }: { source: Source }) {
  return (
    <section aria-labelledby="counts-source-title" className="flex flex-col gap-1 px-1 text-sm text-muted-foreground">
      <h3 id="counts-source-title" className="text-sm font-semibold text-foreground">
        {source.title}
      </h3>
      <p>
        {source.approved} {source.unknown}
      </p>
      <ul className="flex flex-col gap-0.5 md:flex-row md:flex-wrap md:gap-x-5">
        {source.programs.map((p) => (
          <li key={p.id} className="flex items-center gap-1.5">
            <PathSwatch index={p.marker} />
            <span>
              <span className="text-foreground">{p.name}:</span> {p.text}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
