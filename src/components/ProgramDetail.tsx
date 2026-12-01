import type {
  ProgramDetail as ProgramDetailData,
  ProgramDetailConditions,
  ProgramDetailOutcome,
} from "@/lib/toProgramDetail";

// The server decides the facts; this component only chooses the words.
function ConditionsLine({ conditions }: { conditions: ProgramDetailConditions }) {
  let text: string;
  if (conditions.kind === "confirmed") {
    text = conditions.note ?? "Conditions apply. Ask the program for details.";
  } else if (conditions.kind === "reported") {
    text = "Participants reported conditions may apply.";
  } else {
    text = "Requirements not listed. Ask at the info session or contact the program.";
  }
  return <p className="text-sm text-muted-foreground">{text}</p>;
}

// Zero parts are omitted: "4 navigator-verified · 6 self-reported".
function sourceLine(v: { selfReported: number; navigatorVerified: number; orgConfirmed: number }): string {
  return [
    v.navigatorVerified > 0 ? `${v.navigatorVerified} navigator-verified` : null,
    v.orgConfirmed > 0 ? `${v.orgConfirmed} org-confirmed` : null,
    v.selfReported > 0 ? `${v.selfReported} self-reported` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function OutcomeBox({ outcome }: { outcome: ProgramDetailOutcome }) {
  if (outcome.kind === "error") {
    return <p className="text-lg font-medium text-foreground">Outcome data unavailable</p>;
  }
  if (outcome.kind === "hidden") {
    return (
      <p className="text-lg font-medium text-foreground">
        Not enough reports yet — fewer than 3 known outcomes so far.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {/* Same size and weight as the pay line; neutral color, no rank or percent. */}
      <p className="text-lg font-medium text-foreground">
        {outcome.jobCount} of {outcome.knownCount} got a job within 90 days of leaving
      </p>
      <p className="text-sm text-muted-foreground">
        Counts navigator-approved reports from people who left at least 90 days ago. Unknown answers
        aren&apos;t counted as no.
      </p>
      <p className="text-sm text-foreground">{sourceLine(outcome.verification)}</p>
      {outcome.unknownCount > 0 && (
        <p className="text-sm text-muted-foreground">
          {outcome.unknownCount} {outcome.unknownCount === 1 ? "outcome" : "outcomes"} unknown (not
          counted)
        </p>
      )}
      {outcome.tooEarlyCount > 0 && (
        <p className="text-sm text-muted-foreground">
          {outcome.tooEarlyCount} still in their 90-day window
        </p>
      )}
      <p className="text-sm text-muted-foreground">Most recent exit counted: {outcome.latestExit}</p>
    </div>
  );
}

export function ProgramDetail({ detail }: { detail: ProgramDetailData }) {
  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-semibold text-primary">{detail.name}</h1>
        <p className="text-muted-foreground">
          {detail.orgName} · {detail.area}
        </p>
        {detail.shortDescription && <p className="text-foreground">{detail.shortDescription}</p>}
        <p className="text-sm text-muted-foreground">Duration: {detail.duration}</p>
        {detail.infoUrl && (
          <a
            href={detail.infoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-fit text-sm text-primary underline-offset-4 hover:underline focus-visible:underline"
          >
            Program info
          </a>
        )}
      </header>

      <section className="flex flex-col gap-2 rounded-xl border bg-card p-5 text-card-foreground">
        <h2 className="font-heading text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Pay
        </h2>
        <p className="text-lg font-medium text-foreground">{detail.payText}</p>
        <ConditionsLine conditions={detail.conditions} />
      </section>

      <section className="flex flex-col gap-2 rounded-xl border bg-card p-5 text-card-foreground">
        <h2 className="font-heading text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Where it led
        </h2>
        <OutcomeBox outcome={detail.outcome} />
      </section>

      {detail.lastConfirmed && (
        <p className="text-sm text-muted-foreground">Last confirmed {detail.lastConfirmed}</p>
      )}
    </article>
  );
}
