import { SEED_PROGRAMS } from "@/data/seedData";
import { routeSummary } from "@/lib/routes/routeSummary";
import type { Route, RouteEnding } from "@/lib/routes/types";

const ENDING_LABEL: Record<RouteEnding, string> = {
  job: "Job",
  no_job: "No job",
  in_training: "Still in training",
};

const PROGRAM_NAMES = new Map(SEED_PROGRAMS.map((p) => [p.id, p.name]));
const BAR_AREA_PX = 96;

function dollars(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function RouteCard({ route, maxCents }: { route: Route; maxCents: number }) {
  const summary = routeSummary(route);
  const months = [...route.months].sort((a, b) => a.month - b.month);

  return (
    <article className="flex flex-col gap-4 rounded-xl border bg-card p-5 text-card-foreground">
      <header>
        <h2 className="font-heading text-xl font-semibold text-primary">{route.name}</h2>
        <p className="text-sm text-muted-foreground">
          {route.personName} (fictional). {route.tagline}
        </p>
      </header>

      {/* One neutral color, one shared scale across all three routes; no color judgment. */}
      <div aria-hidden="true" className="flex items-end gap-1" style={{ height: BAR_AREA_PX + 20 }}>
        {months.map((m) => {
          const height = maxCents > 0 ? Math.round((m.incomeCents / maxCents) * BAR_AREA_PX) : 0;
          return (
            <div key={m.month} className="flex flex-1 flex-col items-center justify-end gap-1">
              {m.incomeCents > 0 ? (
                <div className="w-full rounded-sm bg-primary" style={{ height: Math.max(height, 2) }} />
              ) : (
                <div className="h-3 w-full rounded-sm border border-dashed border-muted-foreground" />
              )}
              <span className="text-[10px] leading-none text-muted-foreground">{m.month}</span>
            </div>
          );
        })}
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">Month since coming home. Dashed = no income.</p>

      <dl className="grid grid-cols-1 gap-2 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Total earned</dt>
          <dd className="font-medium">{dollars(summary.totalCents)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Months with no income</dt>
          <dd className="font-medium">{summary.noIncomeMonths}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Where they ended</dt>
          <dd className="font-medium">{ENDING_LABEL[summary.ending]}</dd>
        </div>
        {summary.monthsCovered < 12 && (
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Months of data</dt>
            <dd className="font-medium">{summary.monthsCovered}</dd>
          </div>
        )}
      </dl>

      <ol className="flex flex-col gap-1 border-t pt-3 text-sm">
        {months.map((m) => {
          const names = m.programIds.map((id) => PROGRAM_NAMES.get(id) ?? id);
          const where = names.length > 0 ? names.join(" + ") : m.kind === "job" ? "Job" : "No program";
          return (
            <li key={m.month}>
              <span className="font-medium">Month {m.month}:</span> {dollars(m.incomeCents)}, {where}.{" "}
              <span className="text-muted-foreground">{m.note}</span>
            </li>
          );
        })}
      </ol>
    </article>
  );
}

export function RoutesView({ routes }: { routes: Route[] }) {
  const maxCents = Math.max(0, ...routes.flatMap((r) => r.months.map((m) => m.incomeCents)));
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-start">
      {routes.map((r) => (
        <RouteCard key={r.id} route={r} maxCents={maxCents} />
      ))}
    </div>
  );
}
