import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { toProgramDetail } from "@/lib/toProgramDetail";
import { ProgramDetail } from "@/components/ProgramDetail";
import { PageShell } from "@/components/PageShell";
import { ShareReport } from "@/components/ShareReport";
import { AddToCompare } from "@/components/AddToCompare";
import { CompareBar } from "@/components/CompareBar";
import { CompareSelection } from "@/components/CompareSelection";
import { ProgramContactCard } from "@/components/ProgramContactCard";
import { contactFor } from "@/lib/programContacts";

// U51: the sample contact is plain text; phones are asked not to turn its number or email into a link.
export const metadata: Metadata = { formatDetection: { telephone: false, email: false, address: false } };

// Request-time: params and the database are read per visit, inside Suspense (cacheComponents is on).
async function ProgramDetailLoader({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  // Active only: a retired or unknown id shows the not-found page.
  const program = await prisma.program.findFirst({
    where: { id, ...PUBLIC_PROGRAM_WHERE },
    include: { reports: { where: { status: "approved" } } }, // pending/rejected never leave the DB for public pages
  });
  // Renders the not-found UI but still returns HTTP 200: the shell has already streamed (known limitation).
  if (!program) notFound();

  // Active ids only (no other columns), so shared compare picks of retired programs don't count here either.
  const activeIds = (await prisma.program.findMany({ where: PUBLIC_PROGRAM_WHERE, select: { id: true } })).map((p) => p.id);
  const now = new Date();
  // Pacific year for the report form's year list (late Dec 31 Pacific is still that year).
  const currentYear = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric" }).format(now));
  // U36: the same compare picks and bar as the Programs page.
  return (
    <CompareSelection activeIds={activeIds}>
      <div className="flex flex-col gap-6">
        <ProgramDetail detail={toProgramDetail(program, program.reports, now)} />
        <ProgramContactCard contact={contactFor(program.id)} />
        <AddToCompare id={program.id} />
        <ShareReport programId={program.id} currentYear={currentYear} />
      </div>
      <CompareBar />
    </CompareSelection>
  );
}

export default function ProgramDetailPage({ params }: PageProps<"/programs/[id]">) {
  return (
    <PageShell width="reading">
      <Link
        href="/programs"
        className="tap-44 w-fit text-sm text-primary underline-offset-4 hover:underline focus-visible:underline"
      >
        ← All programs
      </Link>
      <Suspense fallback={<p className="text-muted-foreground">Loading program…</p>}>
        <ProgramDetailLoader params={params} />
      </Suspense>
    </PageShell>
  );
}
