"use client";

import { useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";
import { SELECTED_RING } from "@/lib/selectedLook";
import { routeDisplayName } from "@/lib/routes/displayNames";
import { programLinks } from "@/lib/routes/programLinks";
import { turningPoints, yearEndLine } from "@/lib/routes/turningPoints";
import { routeSummary } from "@/lib/routes/routeSummary";
import { nextTabIndex } from "@/lib/routes/tabKeys";
import type { Route, RouteEnding } from "@/lib/routes/types";

const ENDING_LABEL: Record<RouteEnding, string> = {
  job: "Job",
  no_job: "No job",
  in_training: "Still in training",
};

const BAR_AREA_PX = 120; // U35: 120 (was 128) so the bars fit the first screen at 1024×640; one shared scale still
const PIN_ROOM_PX = 44; // pin 24 + two 4 px gaps + the month number 12; a min height, so a larger font grows the area, never spills

function dollars(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

// U40: program names link to their pages when the app has them (plain text otherwise). 44 px tall tap area.
function ProgramNames({ ids, names, linkable }: { ids: string[]; names: Record<string, string>; linkable?: ReadonlySet<string> }) {
  return (
    <>
      {programLinks(ids, names, linkable).map((p, i) => (
        <span key={p.id}>
          {i > 0 && " + "}
          {p.href ? (
            <Link href={p.href} className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">
              {p.name}
            </Link>
          ) : (
            p.name
          )}
        </span>
      ))}
    </>
  );
}

// One road: big totals, the month bars with three numbered pins, the pin list in words, and the folded month list.
function RoadPanel({
  route,
  maxCents,
  programNames,
  linkable,
}: {
  route: Route;
  maxCents: number;
  programNames: Record<string, string>;
  linkable?: ReadonlySet<string>;
}) {
  const summary = routeSummary(route);
  const months = [...route.months].sort((a, b) => a.month - b.month);
  // U47: the pins are the road's three turning points (Lance's picks), numbered like the cards below.
  const points = turningPoints(route);
  const pinAt = new Map(points.map((t, i) => [t.month, i + 1]));
  const yearEnd = yearEndLine(route);

  return (
    <Card as="article" className="flex flex-col gap-4">
      {/* U35: name and tagline share a line when there is room. */}
      <header className="flex flex-col gap-1 md:flex-row md:flex-wrap md:items-baseline md:gap-x-4">
        <h2 className="font-heading text-[22px] leading-tight font-bold md:text-[26px]">{routeDisplayName(route)}</h2>
        <p className="text-sm text-muted-foreground">
          {route.personName} (fictional). {route.tagline}
        </p>
      </header>


      {/* U40: the road and its turning points are the star: side by side on wide screens, before the totals. */}
      <div data-road-star className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <figure className="flex flex-col gap-2">
          {/* One neutral color on one scale shared by all three roads; dashed = no income. Pins are numbered; the cards beside them say what each one is. */}
          <div aria-hidden="true" className="flex items-end gap-1" style={{ minHeight: BAR_AREA_PX + PIN_ROOM_PX }}>
            {months.map((m) => {
              const height = maxCents > 0 ? Math.round((m.incomeCents / maxCents) * BAR_AREA_PX) : 0;
              const pin = pinAt.get(m.month);
              return (
                <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  {pin && (
                    <span
                      data-pin-month={m.month}
                      className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-action text-xs font-bold text-action-foreground ring-2 ring-foreground"
                    >
                      {pin}
                    </span>
                  )}
                  {m.incomeCents > 0 ? (
                    <div className="w-full rounded-sm bg-teal-text" style={{ height: Math.max(height, 2) }} />
                  ) : (
                    <div className="h-3 w-full rounded-sm border border-dashed border-muted-foreground" />
                  )}
                  <span className="num text-xs leading-none text-muted-foreground">{m.month}</span>
                </div>
              );
            })}
          </div>
          <figcaption className="text-sm text-muted-foreground">Month since coming home. Dashed = no income.</figcaption>
        </figure>

        {/* U47: three turning points that open on tap (native <details>: keyboard and no-JavaScript friendly, no
            animation). The first starts open. Closed: number, label, month and a short line. Open: that month's amount
            and its note, word for word from the route data, and its programs (linked when the app has them). */}
        {points.length > 0 && (
        <section data-turning-points aria-labelledby={`turning-points-${route.id}`} className="flex flex-col gap-2">
          <h3 id={`turning-points-${route.id}`} className="font-heading text-lg font-bold">
            Turning points
          </h3>
          <ol className="flex flex-col gap-2">
            {points.map((t, i) => (
              <li key={t.month}>
                <details data-turning-point={t.month} open={i === 0} className="group rounded-[16px] border bg-card">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-[16px] px-3 py-2 [&::-webkit-details-marker]:hidden">
                    <span
                      aria-hidden="true"
                      className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-action text-xs font-bold text-action-foreground ring-2 ring-foreground"
                    >
                      {i + 1}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="font-semibold">
                        {t.label} · Month {t.month}
                      </span>
                      <span className="text-sm text-muted-foreground">{t.short}</span>
                    </span>
                    <ChevronDown aria-hidden className="ml-auto size-5 shrink-0 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" />
                  </summary>
                  <div className="flex flex-col gap-1 border-t px-3 py-3 text-sm">
                    <p>
                      <span className="num font-semibold">{dollars(t.incomeCents)}</span> that month.
                    </p>
                    <p>{t.note}</p>
                    {t.programIds.length > 0 && (
                      <p>
                        <ProgramNames ids={t.programIds} names={programNames} linkable={linkable} />
                      </p>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ol>
          {yearEnd && <p className="text-sm font-medium">{yearEnd}</p>}
        </section>
        )}
      </div>

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <dt className="text-sm text-muted-foreground">Earned in Year 1</dt>
          <dd className="num text-[28px] leading-tight font-bold md:text-[32px]">{dollars(summary.totalCents)}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-sm text-muted-foreground">Months with no income</dt>
          <dd className="num text-[28px] leading-tight font-bold md:text-[32px]">{summary.noIncomeMonths}</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-sm text-muted-foreground">How it ended</dt>
          <dd className="text-[28px] leading-tight font-bold md:text-[32px]">{ENDING_LABEL[summary.ending]}</dd>
        </div>
      </dl>

      <details className="rounded-[16px] border">
        <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold text-primary underline underline-offset-4">
          See it month by month
        </summary>
        <ol className="flex flex-col gap-2 border-t px-4 py-3 text-sm">
          {months.map((m) => {
            const where =
              m.programIds.length > 0 ? <ProgramNames ids={m.programIds} names={programNames} linkable={linkable} /> : m.kind === "job" ? "Job" : "No program";
            return (
              <li key={m.month}>
                <span className="font-semibold">Month {m.month}:</span> <span className="num">{dollars(m.incomeCents)}</span>, {where}.{" "}
                <span className="text-muted-foreground">{m.note}</span>
              </li>
            );
          })}
        </ol>
      </details>
    </Card>
  );
}

// Option A (Lance, Dec 6): one road at a time behind tabs, plus a strip comparing all three. No ranking, no "best".
export function RoutesView({
  routes,
  programNames,
  linkableIds,
}: {
  routes: Route[];
  programNames: Record<string, string>;
  linkableIds?: string[]; // U40: ids whose program page exists; default: every named program
}) {
  const linkable = linkableIds ? new Set(linkableIds) : undefined;
  const [selected, setSelected] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const maxCents = Math.max(0, ...routes.flatMap((r) => r.months.map((m) => m.incomeCents)));
  const current = routes[selected];

  function onKeyDown(e: React.KeyboardEvent) {
    const next = nextTabIndex(selected, e.key, routes.length);
    if (next === null) return;
    e.preventDefault();
    setSelected(next);
    tabs.current[next]?.focus();
  }

  if (!current) return null;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* The tabs wrap onto a second line on narrow phones, so all three are always in view (U24). */}
      <div>
        <div role="tablist" aria-label="Roads" className="flex flex-wrap gap-2" onKeyDown={onKeyDown}>
          {routes.map((r, i) => {
            const isSelected = i === selected;
            return (
              <button
                key={r.id}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`road-tab-${r.id}`}
                aria-selected={isSelected}
                aria-controls={`road-panel-${r.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setSelected(i)}
                // Hallmark fixes (Lance, Dec 11): selected = the shared ring + a check, never an amber fill.
                className={`flex h-12 items-center gap-1.5 rounded-[16px] border border-edge bg-card px-4 text-base font-semibold whitespace-nowrap text-foreground ${
                  isSelected ? SELECTED_RING : "lift hover:bg-muted"
                }`}
              >
                {/* The check's space is always kept (invisible when not picked), so a tab never changes width. */}
                <Check aria-hidden="true" className={`size-4 ${isSelected ? "" : "invisible"}`} strokeWidth={3} />
                {routeDisplayName(r)}
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel" id={`road-panel-${current.id}`} aria-labelledby={`road-tab-${current.id}`}>
        <RoadPanel route={current} maxCents={maxCents} programNames={programNames} linkable={linkable} />
      </div>

      <section aria-labelledby="all-three" className="flex flex-col gap-3">
        <h2 id="all-three" className="font-heading text-[22px] leading-tight font-bold md:text-[26px]">
          All three side by side
        </h2>
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {routes.map((r, i) => {
            const s = routeSummary(r);
            const isSelected = i === selected;
            return (
              <li key={r.id}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelected(i)}
                  // Selected: ring + check; keep-ring holds the ring while the card lifts on hover.
                  className={`lift flex w-full flex-col gap-1 rounded-[16px] border border-edge bg-card p-4 text-left hover:bg-muted ${
                    isSelected ? `${SELECTED_RING} keep-ring` : ""
                  }`}
                >
                  <span className="flex items-center justify-between gap-2 font-semibold">
                    {routeDisplayName(r)}
                    {isSelected && (
                      <span className="flex items-center gap-1 text-sm font-normal text-muted-foreground">
                        <Check aria-hidden="true" className="size-4 text-foreground" strokeWidth={3} />
                        Showing
                      </span>
                    )}
                  </span>
                  <span className="text-sm">
                    Year 1: <span className="num font-semibold">{dollars(s.totalCents)}</span>
                  </span>
                  <span className="text-sm">
                    No income: <span className="num font-semibold">{s.noIncomeMonths}</span> {s.noIncomeMonths === 1 ? "month" : "months"}
                  </span>
                  <span className="text-sm">Ended: {ENDING_LABEL[s.ending]}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
