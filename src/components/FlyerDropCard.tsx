import Link from "next/link";
import { Camera } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export const FLYER_CARD_LINE = "Snap a program flyer. Reroute drafts the listing; you check every field before it counts.";

// Admin (Lance, Dec 9): Flyer Drop is hard to miss: a card at the top of the navigator view with one clear button.
// The page renders it only when Flyer Drop is on (FLYER_DROP_DISABLED hides it).
export function FlyerDropCard() {
  return (
    <section
      data-flyer-card
      aria-labelledby="flyer-card-title"
      className="flex flex-col gap-4 rounded-[20px] border-2 border-edge bg-card p-5 text-card-foreground shadow-[var(--shadow-card)] sm:flex-row sm:items-center md:p-6"
    >
      <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-action text-action-foreground">
        <Camera className="size-6" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 id="flyer-card-title" className="font-heading text-xl leading-tight font-bold">Add from a flyer</h2>
        <p className="text-foreground">{FLYER_CARD_LINE}</p>
      </div>
      <Link href="/navigator/programs/new?from=flyer" className={buttonVariants({ size: "action" }) + " w-full shrink-0 sm:w-auto"}>
        <Camera aria-hidden="true" />
        Add from a flyer
      </Link>
    </section>
  );
}
