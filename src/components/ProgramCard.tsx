import Link from "next/link";
import { CompareToggle } from "@/components/CompareToggle";
import { PayLine } from "@/components/PayLine";
import { SelectableCard } from "@/components/SelectableCard";
import type { ProgramCard as ProgramCardData, ProgramCardOutcome } from "@/lib/toProgramCard";

// Right under the pay: 16 px, medium weight, neutral color, never green or red, no rank or percent.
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
    <SelectableCard id={card.id}>
      <h2 className="font-heading pr-8 text-lg leading-6 font-semibold text-primary">
        <Link
          href={`/programs/${card.id}`}
          className="underline-offset-4 after:absolute after:inset-0 after:rounded-[20px] hover:underline focus-visible:underline focus-visible:outline-none!"
        >
          {card.name}
        </Link>
      </h2>
      <p className="text-sm text-muted-foreground">
        {card.orgName} · {card.area}
      </p>
      <PayLine text={card.payText} className="mt-2" />
      <OutcomeLine outcome={card.outcome} />
      <div className="mt-auto pt-2">
        <CompareToggle id={card.id} name={card.name} />
      </div>
    </SelectableCard>
  );
}
