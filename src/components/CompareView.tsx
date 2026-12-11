import Link from "next/link";
import { ChevronDown, Sparkles, X } from "lucide-react";
import { AskOutside } from "@/components/AskOutside";
import { buttonVariants } from "@/components/ui/button";
import { stackHref } from "@/lib/stack/stackFromIds";
import { PrimaryLink, SecondaryLink, StateMessage } from "@/components/StateMessage";
import { PathBuilder } from "@/components/PathBuilder";
import { PathSwatch } from "@/components/PathSwatch";
import { CompareDash } from "@/components/CompareDash";
import { compareDash, countsSource } from "@/lib/compareDash";
import { formatEffort } from "@/lib/pathChart/effortText";
import { ifHiredNote } from "@/lib/pathChart/pathTypeNote";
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

// Static class names so Tailwind can see them; one tile per program, side by side on md+.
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
  const boxes = compareDash(comparison, projection);
  const markers = boxes[0].items.map((i) => i.marker); // each program's chart marker (color plus shape)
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
    // Hallmark fixes (Lance, Dec 11): 20 → 16 px between the picks and Path Builder (first-screen chart).
    <div className="flex flex-col gap-4">
      {/* Compact chips: name links to the detail page; Remove rebuilds ?ids without that id. */}
      {/* R2: 16 px of clear space between the buttons and the chips (sm+: 24 px gap minus the pill's 8 px overflow). */}
      <section aria-labelledby="comparing-title" className="flex flex-col gap-4 sm:gap-6">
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
                    <Link href={`/programs/${program.id}`} className={`tap-44 inline-block ${linkClass}`}>
                      {program.name}
                    </Link>
                  </h2>
                  {/* U35: the org name wraps (2 lines at most for these names), never cut off with "…". */}
                  <p className="text-sm leading-snug text-muted-foreground">{program.orgName}</p>
                </div>
                {/* R2: small and quiet (muted, regular weight), still a 44 px tap area with the program's name. */}
                <Link
                  href={`/compare?ids=${remaining}`}
                  aria-label={`Remove ${program.name}`}
                  className="ml-2 flex h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-[12px] px-2 text-sm font-normal text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X aria-hidden="true" className="size-3.5" />
                  Remove
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <PathBuilder data={projection} summary={<CompareDash boxes={boxes} />} />
      {/* Release 2: where the counts come from, right under the chart and always open (the details are folded). */}
      <CountsSource source={countsSource(comparison, projection)} />

      {/* U49: the details, folded so the boxes and the chart lead. R2: a full-width bar with a chevron (it turns
          instantly: no new motion), and one tile per program with its chart marker. Existing data and words only. */}
      <details data-program-details className="group rounded-[20px] border bg-card">
        <summary className="flex min-h-12 w-full cursor-pointer list-none items-center justify-between gap-3 rounded-[20px] px-5 font-semibold text-foreground hover:bg-muted md:px-6 [&::-webkit-details-marker]:hidden">
          Program details: pay, length, who verified
          <ChevronDown aria-hidden="true" className="size-5 shrink-0 transition-none group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-3 border-t px-4 py-4 md:px-6">
          <ul className={`grid gap-4 ${columns}`}>
            {comparison.programs.map((program, index) => {
              const path = projection?.paths.find((p) => p.programId === program.id);
              const pathType = projection?.pathTypes[program.id];
              const note = ifHiredNote(pathType);
              return (
                <li
                  key={program.id}
                  data-program-tile
                  className="flex flex-col gap-3 rounded-[16px] border bg-card p-4 text-card-foreground shadow-[var(--shadow-card)]"
                >
                  <h3 className="flex items-center gap-2 font-heading text-lg leading-tight font-bold text-foreground">
                    <PathSwatch index={markers[index]} />
                    {program.name}
                  </h3>
                  <dl className="flex flex-col gap-3">
                    {comparison.rows.map((row) => (
                      <div key={row.key} className="flex flex-col gap-0.5">
                        <dt className="text-sm text-muted-foreground">{ROW_LABELS[row.key]}</dt>
                        <dd>
                          <Cell row={row} index={index} />
                        </dd>
                      </div>
                    ))}
                    {path && (
                      <div className="flex flex-col gap-0.5">
                        <dt className="text-sm text-muted-foreground">Effort</dt>
                        <dd className="text-foreground">
                          {formatEffort(path.effort, pathType)}
                          {note && <span className="text-sm italic text-muted-foreground"> ({note})</span>}
                        </dd>
                      </div>
                    )}
                  </dl>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-muted-foreground">
            Counts navigator-approved reports from people who left at least 90 days ago. Unknown answers aren&apos;t
            counted as no.
          </p>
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
