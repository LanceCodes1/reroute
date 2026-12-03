import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { toProgramDetail } from "@/lib/toProgramDetail";
import { ProgramDetail } from "@/components/ProgramDetail";
import { ShareReport } from "@/components/ShareReport";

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

  const now = new Date();
  // Pacific year for the report form's year list (late Dec 31 Pacific is still that year).
  const currentYear = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric" }).format(now));
  return (
    <>
      <ProgramDetail detail={toProgramDetail(program, program.reports, now)} />
      <ShareReport programId={program.id} currentYear={currentYear} />
    </>
  );
}

export default function ProgramDetailPage({ params }: PageProps<"/programs/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 bg-background px-4 py-8">
      <Link
        href="/programs"
        className="w-fit text-sm text-primary underline-offset-4 hover:underline focus-visible:underline"
      >
        ← All programs
      </Link>
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities.
      </p>
      <Suspense fallback={<p className="text-muted-foreground">Loading program…</p>}>
        <ProgramDetailLoader params={params} />
      </Suspense>
    </main>
  );
}
