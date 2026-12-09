import Link from "next/link";
import { Sparkles, X } from "lucide-react";
import { AskOutside } from "@/components/AskOutside";
import { buttonVariants } from "@/components/ui/button";
import { stackHref } from "@/lib/stack/stackFromIds";
import { PrimaryLink, SecondaryLink, StateMessage } from "@/components/StateMessage";
import { EffortRows, PathBuilder } from "@/components/PathBuilder";
import { CompareDash } from "@/components/CompareDash";
import { compareDash, countsSource } from "@/lib/compareDash";
import { CountsSource } from "@/components/CountsSource";
import type { PathBuilderData } from "@/lib/loadComparison";
import { toAriInput } from "@/lib/ari/ariInput";
import { ariHref } from "@/lib/ariPage";
import { OUTSIDE_CHOICES, buildOutsideQuestion } from "@/lib/askOutside";
import { formatPacificDate } from "@/lib/formatPacificDate";
import { formatSourceLine } from "@/lib/formatSourceLine";
import type { Comparison, ComparisonRow } from "@/lib/comparePrograms";
import type { OutcomeSummary } from "@/lib/programOutcomes";
import { cn } from "@/lib/utils";

const ROW_LABELS: Record<ComparisonRow["key"], string> = {
  pay: "Pay",
  outcome: "Where it led",
  verification: "Verified by",
  duration: "Duration",
  area: "Area",
};

// Static class names so Tailwind can see them; one grid column per program on md+.
const GRID_COLUMNS: Record<number, string> = { 2: "md:grid-cols-2", 3: "md:grid-cols-3" };

const linkClass = "text-primary underline-offset-4 hover:underline focus-visible:underline";

// Outcome cell: same size and weight as pay, neutral color, no rank or percent.
function OutcomeCell({ outcome }: { outcome: OutcomeSummary }) {
  if (outcome.hidden || outcome.jobCount === null || outcome.knownCount === null || !outcome.latestExitDate) {
    return <p className="text-lg font-semibold text-foreground">Not enough reports yet</p>;
  }
  return (
    <>
      <p className="text-lg font-semibold text-teal-text">
        <span className="num">
          {outcome.jobCount} of {outcome.knownCount}
        </span>{" "}
        got a job within 90 days of leaving
      </p>
      <p className="text-sm text-muted-foreground">
        Most recent exit: {formatPacificDate(outcome.latestExitDate, "month")}
      </p>
    </>
  );
}

function Cell({ row, index }: { row: ComparisonRow; index: number }) {
  switch (row.key) {
    case "outcome":
      return <OutcomeCell outcome={row.cells[index]} />;
    case "verification":
      return <p className="text-foreground">{formatSourceLine(row.cells[index])}</p>;
    case "pay":
      // Pay is the strongest figure on the page (DESIGN-SYSTEM 4).
      return <p className="num text-2xl leading-tight font-bold text-foreground md:text-[28px]">{row.cells[index]}</p>;
    case "duration":
    case "area":
      return <p className="text-foreground">{row.cells[index]}</p>;
  }
}

// Shared with /ari (U39), so both pages say the same thing about removed or extra programs.
export function comparisonNotes(missingCount: number, extraCount: number, anyHidden: boolean): string[] {
  const list: string[] = [];
  if (missingCount === 1) list.push("1 program couldn't be found and was removed.");
  if (missingCount > 1) list.push(`${missingCount} programs couldn't be found and were removed.`);
  if (extraCount > 0) list.push("You can compare up to 3 programs. Showing the first 3.");
  if (anyHidden) {
    list.push("Some programs don't have enough reports yet, so their outcome isn't shown.");
  }
  return list;
}

export function NotesBox({ notes: list }: { notes: string[] }) {
  if (list.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 rounded-[16px] border bg-card px-4 py-3 text-sm text-foreground">
      {list.map((note) => (
        <p key={note}>{note}</p>
      ))}
    </div>
  );
}

export function CompareView({
  comparison,
  projection,
  missingCount,
  extraCount,
}: {
  comparison: Comparison;
  projection: PathBuilderData | null;
  missingCount: number;
  extraCount: number;
}) {
  const columns = GRID_COLUMNS[comparison.programs.length];
  // C5: the "Ask another AI" question is built here on the server from the same computed facts Ari gets.
  // U44: three questions on the same facts; nothing personal goes in.
  let outsideChoices: { key: string; label: string; question: string }[] | null = null;
  try {
    const input = toAriInput(comparison, projection);
    outsideChoices = OUTSIDE_CHOICES.map((c) => ({ key: c.key, label: c.label, question: buildOutsideQuestion(input, c.key) }));
  } catch {
    outsideChoices = null; // the box is left out; the rest of the page still works
  }

  return (
    // U35: 20 px between sections (was 24), so the chart starts on the projector's first screen.
    <div className="flex flex-col gap-5">
      {/* Compact chips: name links to the detail page; Remove rebuilds ?ids without that id. */}
      <section aria-labelledby="comparing-title" className="flex flex-col gap-2 sm:gap-3">
        {/* U32: one row for the back link, the count and (U39) Ask Ari about these. The back link's 44 px tap area
            overflows the row (-my-3), and so does the button's (sm:gap-3 keeps the pill clear of the chips). */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-6">
          <Link href="/programs" className={`-my-3 inline-flex min-h-11 items-center text-sm ${linkClass}`}>
            ← All programs
          </Link>
          <p id="comparing-title" className="text-sm text-muted-foreground">
            Comparing {comparison.programs.length} programs
          </p>
          {/* U39: Ari has its own page; this carries the same programs there. The link is the 44 px tap area; the amber
              pill inside is 36 px, and on wider screens it overflows the row like the back link, so the chart keeps its
              place on the projector's first screen. */}
          <Link
            href={ariHref(comparison.programs.map((p) => p.id))}
            className="inline-flex min-h-11 w-full items-center rounded-[16px] sm:-my-3 sm:ml-auto sm:w-auto"
          >
            <span className={cn(buttonVariants({ size: "action" }), "h-9 w-full sm:w-auto")}>
              <Sparkles aria-hidden="true" />
              Ask Ari about these
            </span>
          </Link>
          {/* U46: an outline button beside Ask Ari (which stays the main button): stack the picked programs. Same 44 px tap
              area with a 36 px pill, so the row (and the chart below it) keeps its place. */}
          <Link href={stackHref(comparison.programs.map((p) => p.id))} className="inline-flex min-h-11 w-full items-center rounded-[16px] sm:-my-3 sm:w-auto">
            <span className={cn(buttonVariants({ variant: "outline", size: "action" }), "lift h-9 w-full sm:w-auto")}>Stack these</span>
          </Link>
        </div>
        <NotesBox notes={comparisonNotes(missingCount, extraCount, comparison.anyHidden)} />
        {/* Chips share one row when there is room (about 3 × 16rem); each name wraps inside its chip, never cut. */}
        <ul className="flex flex-wrap gap-2">
          {comparison.programs.map((program) => {
            const remaining = comparison.programs
              .filter((p) => p.id !== program.id)
              .map((p) => encodeURIComponent(p.id))
              .join(",");
            return (
              <li
                key={program.id}
                className="flex min-h-12 max-w-full min-w-[min(16rem,100%)] flex-1 items-center gap-1 rounded-[16px] border border-edge bg-card py-1 pr-1 pl-4 text-card-foreground"
              >
                <div className="flex min-w-0 flex-1 flex-col">
                  <h2 className="font-heading text-base leading-tight font-bold">
                    <Link href={`/programs/${program.id}`} className={linkClass}>
                      {program.name}
                    </Link>
                  </h2>
                  {/* U35: the org name wraps (2 lines at most for these names), never cut off with "…". */}
                  <p className="text-sm leading-snug text-muted-foreground">{program.orgName}</p>
                </div>
                <Link
                  href={`/compare?ids=${remaining}`}
                  aria-label={`Remove ${program.name}`}
                  className="ml-2 flex h-11 shrink-0 items-center gap-1 rounded-[12px] px-3 text-sm font-semibold text-foreground hover:bg-muted"
                >
                  <X aria-hidden="true" className="size-4" />
                  Remove
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <PathBuilder data={projection} summary={<CompareDash boxes={compareDash(comparison, projection)} />} />
      {/* Release 2: where the counts come from, right under the chart and always open (the details are folded). */}
      <CountsSource source={countsSource(comparison, projection)} />

      {/* U49: the detailed cards and the effort rows, folded so the boxes and the chart lead. */}
      <details className="rounded-[20px] border bg-card">
        <summary className="flex min-h-12 cursor-pointer items-center px-5 font-semibold text-primary underline underline-offset-4 md:px-6">
          See all the details
        </summary>
        <div className="flex flex-col gap-5 border-t px-4 py-4 md:px-6">
      {/* One section per row, in comparePrograms order; every program's cell is labeled by name on small screens. */}
      {comparison.rows.map((row) => (
        <section key={row.key} className="flex flex-col gap-3">
          <h3 className="font-heading text-lg leading-tight font-bold text-foreground">{ROW_LABELS[row.key]}</h3>
          <div className={`grid gap-4 ${columns}`}>
            {comparison.programs.map((program, index) => (
              <div key={program.id} className="flex flex-col gap-1 rounded-[16px] border bg-card p-4 text-card-foreground shadow-[var(--shadow-card)]">
                <p className="text-sm text-muted-foreground md:hidden">{program.name}</p>
                <Cell row={row} index={index} />
              </div>
            ))}
          </div>
          {row.key === "outcome" && (
            <p className="text-sm text-muted-foreground">
              Counts navigator-approved reports from people who left at least 90 days ago. Unknown answers
              aren&apos;t counted as no.
            </p>
          )}
        </section>
      ))}
          {projection && (
            <section aria-labelledby="effort-title" className="flex flex-col gap-3">
              <h3 id="effort-title" className="font-heading text-lg leading-tight font-bold text-foreground">
                Effort
              </h3>
              <EffortRows data={projection} />
            </section>
          )}
        </div>
      </details>

      <Link href="/programs" className="w-fit text-sm font-medium underline underline-offset-4">
        ← Change programs
      </Link>

      {outsideChoices && <AskOutside choices={outsideChoices} />}
    </div>
  );
}

// Fewer than 2 programs after cleanup; the missing and too-many notes still apply above the prompt.
export function CompareEmpty({ missingCount, extraCount }: { missingCount: number; extraCount: number }) {
  return (
    <div className="flex flex-col gap-4">
      <NotesBox notes={comparisonNotes(missingCount, extraCount, false)} />
      <StateMessage
        title="Pick 2 or 3 programs to compare."
        headingLevel={2}
        actions={
          <>
            <PrimaryLink href="/programs">Choose programs</PrimaryLink>
            <SecondaryLink href="/compare?ids=prog-cashout-crew,prog-gold-coast-solar,prog-big-rig-academy">
              See an example: CashOut vs Gold Coast vs Big Rig
            </SecondaryLink>
          </>
        }
      >
        <p>Tick Compare on two or three programs, then open the comparison.</p>
      </StateMessage>
    </div>
  );
}

// comparePrograms threw, so show nothing partial.
export function CompareUnavailable() {
  return (
    <StateMessage title="We couldn't build this comparison." headingLevel={2} alert actions={<PrimaryLink href="/programs">Choose programs</PrimaryLink>}>
      <p>That&apos;s on our side. Pick your programs again, or try again in a moment.</p>
    </StateMessage>
  );
}
