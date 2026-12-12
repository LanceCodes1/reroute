import { BrowseFlyerLink } from "@/components/FlyerParticipant";
import { flyerParticipantsEnabled } from "@/lib/flyer/flyerCap";
import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { toProgramCard } from "@/lib/toProgramCard";
import { ProgramCard } from "@/components/ProgramCard";
import { CompareBar } from "@/components/CompareBar";
import { CompareSelection } from "@/components/CompareSelection";
import { PageShell } from "@/components/PageShell";
import { ProgramsEmpty } from "@/components/ProgramsEmpty";
import { ProgramsHeader } from "@/components/ProgramsHeader";

// Request-time list: the database is read per visit, never at build time.
async function ProgramList() {
  await connection();

  // Active programs only, A→Z, with every report; programOutcomes filters to approved.
  const programs = await prisma.program.findMany({
    where: PUBLIC_PROGRAM_WHERE,
    orderBy: { name: "asc" },
    include: { reports: { where: { status: "approved" } } }, // pending/rejected never leave the DB for public pages
  });

  if (programs.length === 0) return <ProgramsEmpty />;

  const now = new Date();
  // Each card is computed on the server; the page only prints the result.
  const cards = programs.map((program) => toProgramCard(program, program.reports, now));

  // Picks live in client state around the list; the page itself stays a server component.
  return (
    <CompareSelection activeIds={cards.map((card) => card.id)}>
      <ul className="grid gap-4 md:grid-cols-2">
        {cards.map((card) => (
          <li key={card.id}>
            <ProgramCard card={card} />
          </li>
        ))}
      </ul>
      <CompareBar />
    </CompareSelection>
  );
}

// Flyer Drop v2: the quiet entry for a program that's missing, a slim line under the intro (Lance, Dec 11).
// Read at request time so the participant off switch works as before; hidden when it's off.
async function BrowseFlyerSlot() {
  await connection();
  return (
    <BrowseFlyerLink
      enabled={flyerParticipantsEnabled({
        FLYER_DROP_DISABLED: process.env.FLYER_DROP_DISABLED,
        FLYER_DROP_PARTICIPANTS_DISABLED: process.env.FLYER_DROP_PARTICIPANTS_DISABLED,
      })}
    />
  );
}

export default function ProgramsPage() {
  return (
    <PageShell width="wide">
      <ProgramsHeader />
      <Suspense fallback={null}>
        <BrowseFlyerSlot />
      </Suspense>
      <Suspense fallback={<p className="text-muted-foreground">Loading programs…</p>}>
        <ProgramList />
      </Suspense>
    </PageShell>
  );
}
