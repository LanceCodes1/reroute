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
    // Stretched link: the title link's ::after covers the card; the Compare checkbox sits above it (z-10).
    <article className="relative flex h-full flex-col gap-2 rounded-xl border bg-card p-5 text-card-foreground transition-[transform,box-shadow] motion-safe:hover:-translate-y-0.5 hover:shadow-md motion-safe:has-[a:focus-visible]:-translate-y-0.5 has-[a:focus-visible]:shadow-md has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring">
      <h2 className="font-heading text-lg font-semibold text-primary">
        <Link
          href={`/programs/${card.id}`}
          className="underline-offset-4 outline-none after:absolute after:inset-0 after:rounded-xl hover:underline focus-visible:underline"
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
