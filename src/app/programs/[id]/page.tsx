import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { toProgramDetail } from "@/lib/toProgramDetail";
import { ProgramDetail } from "@/components/ProgramDetail";

// Request-time: params and the database are read per visit, inside Suspense (cacheComponents is on).
async function ProgramDetailLoader({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  // Active only: a retired or unknown id shows the not-found page.
  const program = await prisma.program.findFirst({
    where: { id, ...PUBLIC_PROGRAM_WHERE },
    include: { reports: true },
  });
  // Renders the not-found UI but still returns HTTP 200: the shell has already streamed (known limitation).
  if (!program) notFound();

  return <ProgramDetail detail={toProgramDetail(program, program.reports, new Date())} />;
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
