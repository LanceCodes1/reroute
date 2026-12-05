import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProgramForm } from "@/components/ProgramForm";
import { navigatorAccess } from "@/lib/navigatorAuth";
import { createProgramAction } from "../../actions";

export const metadata: Metadata = { title: "Add program · Admin · Navigator | Reroute" };

// The role is checked on the server before the form renders.
async function Gate() {
  if ((await navigatorAccess()) !== "ok") notFound();
  return <ProgramForm action={createProgramAction} submitLabel="Add program" />;
}

export default function NewProgramPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 bg-background px-4 py-8">
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities.
      </p>
      <Link href="/navigator" className="text-sm text-primary underline-offset-4 hover:underline">← Back to programs</Link>
      <h1 className="font-heading text-3xl font-semibold text-primary">Add program</h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Gate />
      </Suspense>
    </main>
  );
}
