import Link from "next/link";
import { CompareToggle } from "@/components/CompareToggle";
import type { ProgramCard as ProgramCardData, ProgramCardOutcome } from "@/lib/toProgramCard";

// Same size and weight as the pay line; neutral color, never green or red, no rank or percent.
function OutcomeLine({ outcome }: { outcome: ProgramCardOutcome }) {
  switch (outcome.kind) {
    case "shown":
      return (
        <p className="font-medium text-foreground">
          {outcome.jobCount} of {outcome.knownCount} got a job within 90 days of leaving
        </p>
      );
    case "hidden":
      return <p className="font-medium text-foreground">Not enough reports yet</p>;
    case "error":
      return <p className="font-medium text-foreground">Outcome data unavailable</p>;
  }
}

export function ProgramCard({ card }: { card: ProgramCardData }) {
  return (
    <article className="flex h-full flex-col gap-2 rounded-xl border bg-card p-5 text-card-foreground">
      <h2 className="font-heading text-lg font-semibold text-primary">
        <Link
          href={`/programs/${card.id}`}
          className="underline-offset-4 hover:underline focus-visible:underline"
        >
          {card.name}
        </Link>
      </h2>
      <p className="text-sm text-muted-foreground">
        {card.orgName} · {card.area}
      </p>
      <p className="font-medium text-foreground">{card.payText}</p>
      <div className="mt-auto pt-2">
        <OutcomeLine outcome={card.outcome} />
      </div>
      <CompareToggle id={card.id} name={card.name} />
    </article>
  );
}
