import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProgramForm } from "@/components/ProgramForm";
import { navigatorAccess } from "@/lib/navigatorAuth";
import { prisma } from "@/lib/prisma";
import { programToFormValues } from "@/lib/programFormValues";
import { updateProgramAction } from "../../../actions";

export const metadata: Metadata = { title: "Edit program · Admin · Navigator | Reroute" };

// The role is checked on the server before any program data is loaded.
async function Gate({ params }: { params: Promise<{ id: string }> }) {
  if ((await navigatorAccess()) !== "ok") notFound();
  const { id } = await params;
  const program = await prisma.program.findUnique({ where: { id } });
  if (!program) notFound();
  return (
    <ProgramForm
      action={updateProgramAction.bind(null, id)}
      initialValues={programToFormValues(program)}
      submitLabel="Save changes"
    />
  );
}

export default function EditProgramPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 bg-background px-4 py-8">
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities.
      </p>
      <Link href="/navigator" className="text-sm text-primary underline-offset-4 hover:underline">← Back to programs</Link>
      <h1 className="font-heading text-3xl font-semibold text-primary">Edit program</h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Gate params={params} />
      </Suspense>
    </main>
  );
}
