import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadComparison } from "@/lib/loadComparison";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { ariPrefillNote } from "@/lib/copilot/flags";
import { ARI_INTRO_LINE, ariReturnTo, compareHref } from "@/lib/ariPage";
import { DEMO_TRIO } from "@/data/seedData";
import { AskAriPanel } from "@/components/AskAriPanel";
import { NotesBox, comparisonNotes } from "@/components/CompareView";
import { PrimaryLink, StateMessage } from "@/components/StateMessage";
import { TabPicksGate } from "@/components/TabPicksGate";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PAGE_HEADING } from "@/lib/pageHeading";

// Vercel time limit for this page and its Server Actions (Ask Ari: up to 20 s for the model, plus DB calls).
export const maxDuration = 30;

const linkClass = "inline-flex min-h-11 w-fit items-center text-primary underline underline-offset-4";

// The programs Ari will talk about, and the way back to their comparison (or, for the example, to choosing your own).
async function AriFor({ raw, example, note }: { raw: string | string[]; example: boolean; note?: string }) {
  const loaded = await loadComparison(raw);
  if (loaded.kind === "unavailable") {
    return (
      <StateMessage title="We couldn't load these programs." headingLevel={2} alert actions={<PrimaryLink href="/programs">Choose programs</PrimaryLink>}>
        <p>That&apos;s on our side. Pick your programs again, or try again in a moment.</p>
      </StateMessage>
    );
  }
  if (loaded.kind === "empty") {
    return (
      <div className="flex flex-col gap-4">
        <NotesBox notes={comparisonNotes(loaded.missingCount, loaded.extraCount, false)} />
        <StateMessage title="Pick 2 or 3 programs to ask Ari about." headingLevel={2} actions={<PrimaryLink href="/programs">Choose programs</PrimaryLink>}>
          <p>Tick Compare on two or three programs, then come back to Ask Ari.</p>
        </StateMessage>
      </div>
    );
  }

  const programs = loaded.comparison.programs.map((p) => ({ id: p.id, name: p.name }));
  const ids = programs.map((p) => p.id);
  return (
    <>
      <NotesBox notes={comparisonNotes(loaded.missingCount, loaded.extraCount, false)} />
      {/* U44: the program names, kept small and centered under the intro. */}
      <section aria-labelledby="ari-programs-title" className="flex flex-col items-center gap-2 text-center">
        <h2 id="ari-programs-title" className="text-sm text-muted-foreground">
          Asking about {programs.length} programs
        </h2>
        {/* R2: one plain line saying where these came from. */}
        <p className="text-sm text-foreground">{example ? "Showing an example. Pick your own with Choose programs." : "The programs you picked"}</p>
        {/* R2: flat labels, not buttons: a quiet fill, no outline, no pill, no shadow. */}
        <ul className="flex flex-wrap justify-center gap-2">
          {programs.map((p) => (
            <li key={p.id} className="rounded-md bg-muted px-2.5 py-1 text-sm font-medium text-foreground">
              {p.name}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          <Link href={compareHref(ids)} className={linkClass}>
            Back to this comparison
          </Link>
          {/* Outline, so the panel keeps one main button. */}
          {example && (
            <Link href="/programs" className={cn(buttonVariants({ variant: "outline", size: "action" }), "w-full sm:w-auto")}>
              Choose programs
            </Link>
          )}
        </div>
      </section>
      <AskAriPanel key={note ?? ""} programs={programs} returnTo={ariReturnTo(ids)} initialNote={note} />
    </>
  );
}

// Request-time: searchParams and the database are read per visit, inside Suspense (cacheComponents is on).
async function AriLoader({ searchParams }: Pick<PageProps<"/ari">, "searchParams">) {
  await connection();
  const { ids: raw, q } = await searchParams;
  if (raw !== undefined && raw !== "") return <AriFor raw={raw} example={false} note={ariPrefillNote(q)} />;

  // No ids: this tab's picks if there are 2 or 3 (the gate moves to /ari?ids=…), otherwise the demo trio as an example.
  const activeIds = (await prisma.program.findMany({ where: PUBLIC_PROGRAM_WHERE, select: { id: true } })).map((p) => p.id);
  return (
    <TabPicksGate activeIds={activeIds}>
      <AriFor raw={DEMO_TRIO.join(",")} example />
    </TabPicksGate>
  );
}

export default function AriPage({ searchParams }: PageProps<"/ari">) {
  return (
    // U44: a centered, narrower column so the page reads top to bottom: heading, one line, programs, then the box.
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 bg-background px-4 pt-6 pb-8">
      <h1 className={`text-center ${PAGE_HEADING}`}>Ask Ari</h1>
      <p className="text-center text-base text-foreground">{ARI_INTRO_LINE}</p>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <AriLoader searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
