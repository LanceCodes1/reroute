import { PathChart } from "@/components/PathChart";
import { PathSwatch } from "@/components/PathSwatch";
import { EFFORT_KEY, formatEffort } from "@/lib/pathChart/effortText";
import { formatMoneyCents } from "@/lib/pathChart/formatMoney";
import { summaryItems } from "@/lib/pathChart/summaryText";
import { formatMonthLabel, stopTableLine } from "@/lib/pathChart/stopLabels";
import { ifHiredNote } from "@/lib/pathChart/pathTypeNote";
import type { PathBuilderData } from "@/lib/loadComparison";
import { TryAgainButton } from "@/components/TryAgainButton";
import { PROJECTION_LABEL } from "@/lib/projection/types";

// Effort per path, under the chart. Stacks on phones.
function EffortRows({ data }: { data: PathBuilderData }) {
  return (
    <ul className="grid gap-3 md:grid-cols-3">
      {data.paths.map((p, i) => (
        <li key={p.programId} className="flex flex-col gap-1 rounded-[16px] border bg-card px-4 py-3 text-card-foreground">
          <p className="flex items-center gap-2 font-semibold">
            <PathSwatch index={i} />
            {p.name}
            {ifHiredNote(data.pathTypes[p.programId]) && (
              <span className="text-sm font-normal italic text-muted-foreground">{ifHiredNote(data.pathTypes[p.programId])}</span>
            )}
          </p>
          <p className="text-sm text-muted-foreground">Effort</p>
          <p className="text-sm text-foreground">{formatEffort(p.effort, data.pathTypes[p.programId])}</p>
        </li>
      ))}
    </ul>
  );
}

const tableName = (name: string, pathType: string | null | undefined) => {
  const note = ifHiredNote(pathType);
  return note ? `${name} (${note})` : name;
};

// The same numbers as the chart, for screen readers. Unknown is a word, never $0.
function ChartTable({ data }: { data: PathBuilderData }) {
  const months = data.paths[0]?.months.map((m) => m.month) ?? [];
  return (
    <div className="sr-only">
    <table>
      <caption>Projected earnings per month for each path, in dollars. {PROJECTION_LABEL}.</caption>
      <thead>
        <tr>
          <th scope="col">When</th>
          {data.paths.map((p) => (
            <th key={p.programId} scope="col">{`${tableName(p.name, data.pathTypes[p.programId])}: low, middle, high`}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {months.map((month) => (
          <tr key={month}>
            <th scope="row">{formatMonthLabel(month)}</th>
            {data.paths.map((p) => {
              const m = p.months.find((x) => x.month === month);
              return (
                <td key={p.programId}>
                  {m && m.low !== null && m.mid !== null && m.high !== null
                    ? `${formatMoneyCents(m.low)} to ${formatMoneyCents(m.high)}, middle ${formatMoneyCents(m.mid)}`
                    : "Not enough info"}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
    {data.paths.map((p) => (
      <section key={p.programId}>
        <h3>{`${tableName(p.name, data.pathTypes[p.programId])}: where people stopped`}</h3>
        <p>{p.hidden ? `Outcomes not shown: ${p.hiddenReason ?? "Not enough reports yet"}` : "Outcomes shown"}</p>
        {p.stops.length > 0 ? (
          <ul>
            {p.stops.map((s) => (
              <li key={`${s.type}-${s.month}`}>{stopTableLine(s)}</li>
            ))}
          </ul>
        ) : (
          <p>No stops to show.</p>
        )}
      </section>
    ))}
    </div>
  );
}

// Path Builder: summary row, chart, effort. All numbers were computed on the server.
export function PathBuilder({ data }: { data: PathBuilderData | null }) {
  if (!data) {
    return (
      <section aria-labelledby="path-builder-title" className="flex flex-col gap-2 rounded-[20px] border bg-card p-5 md:p-6">
        <h2 id="path-builder-title" className="font-heading text-[22px] leading-tight font-bold md:text-[26px]">Path Builder</h2>
        <p className="text-muted-foreground">The projection isn&apos;t available right now. The comparison below still works. Refresh the page to try again.</p>
        <TryAgainButton />
      </section>
    );
  }

  const hidden = data.paths.filter((p) => p.hidden);
  return (
    // U35: tighter header, summary and chart card, so the chart starts on the projector's first screen.
    <section aria-labelledby="path-builder-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1 md:flex-row md:flex-wrap md:items-baseline md:gap-x-4">
        <h2 id="path-builder-title" className="font-heading text-[22px] leading-tight font-bold md:text-[26px]">Path Builder</h2>
        <p className="text-sm text-muted-foreground">Earnings per month, month by month in Year 1, then Years 2, 3 and 5.</p>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3">
        {summaryItems(data.summary, data.paths, data.pathTypes).map((item) => (
          <div key={item.label} className="flex flex-col gap-0.5 rounded-[16px] border bg-card px-4 py-2 text-card-foreground">
            <dt className="text-sm text-muted-foreground">{item.label}</dt>
            <dd className="font-heading text-base leading-snug font-bold text-foreground">{item.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-2 rounded-[20px] border bg-card p-4 text-card-foreground shadow-[var(--shadow-card)] md:px-6 md:pt-3 md:pb-6">
        <p className="w-fit rounded-full border px-3 py-1 text-sm text-foreground">{PROJECTION_LABEL}</p>
        <PathChart paths={data.paths} pathTypes={data.pathTypes} />
        {/* U44: what Light, Medium and Heavy on the chart mean (the code's own cutoffs). */}
        <p className="text-sm text-muted-foreground">{EFFORT_KEY}</p>
        {hidden.map((p) => (
          <p key={p.programId} className="text-sm text-muted-foreground">
            {p.name}: Not enough reports yet.{" "}
            {p.months.some((m) => m.mid !== null)
              ? "The chart shows the pay we have; where people ended up isn't shown."
              : "No pay figures yet either, so nothing is drawn."}
          </p>
        ))}
      </div>

      <EffortRows data={data} />
      <ChartTable data={data} />
    </section>
  );
}
