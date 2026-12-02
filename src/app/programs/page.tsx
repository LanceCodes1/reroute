import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { toProgramCard } from "@/lib/toProgramCard";
import { ProgramCard } from "@/components/ProgramCard";
import { CompareBar } from "@/components/CompareBar";
import { CompareSelection } from "@/components/CompareSelection";

// Request-time list: the database is read per visit, never at build time.
async function ProgramList() {
  await connection();

  // Active programs only, A→Z, with every report; programOutcomes filters to approved.
  const programs = await prisma.program.findMany({
    where: PUBLIC_PROGRAM_WHERE,
    orderBy: { name: "asc" },
    include: { reports: { where: { status: "approved" } } }, // pending/rejected never leave the DB for public pages
  });

  if (programs.length === 0) return <p className="text-muted-foreground">No programs to show yet.</p>;

  const now = new Date();
  // Each card is computed on the server; the page only prints the result.
  const cards = programs.map((program) => toProgramCard(program, program.reports, now));

  // Picks live in client state around the list; the page itself stays a server component.
  return (
    <CompareSelection>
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

export default function ProgramsPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 bg-background px-4 py-8">
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities.
      </p>
      <h1 className="font-heading text-3xl font-semibold text-primary">Programs</h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading programs…</p>}>
        <ProgramList />
      </Suspense>
    </main>
  );
}
