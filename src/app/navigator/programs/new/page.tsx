import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProgramForm } from "@/components/ProgramForm";
import { FlyerDrop } from "@/components/FlyerDrop";
import { flyerDropEnabled } from "@/lib/flyer/flyerCap";
import { navigatorAccess } from "@/lib/navigatorAuth";
import { PAGE_HEADING } from "@/lib/pageHeading";
import { createProgramAction } from "../../actions";

export const metadata: Metadata = { title: "Add program · Admin · Navigator | Reroute" };

// The role is checked on the server before the form renders. ?from=flyer adds the Flyer Drop photo panel above the
// same form (unless FLYER_DROP_DISABLED=1); saving is the same action either way.
async function Gate({ searchParams }: Pick<PageProps<"/navigator/programs/new">, "searchParams">) {
  if ((await navigatorAccess()) !== "ok") notFound();
  const { from } = await searchParams;
  if (from === "flyer" && flyerDropEnabled(process.env.FLYER_DROP_DISABLED)) return <FlyerDrop action={createProgramAction} samples />;
  return <ProgramForm action={createProgramAction} submitLabel="Add program" />;
}

export default function NewProgramPage({ searchParams }: PageProps<"/navigator/programs/new">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 bg-background px-4 py-8">
      <Link href="/navigator" className="text-sm text-primary underline-offset-4 hover:underline">← Back to programs</Link>
      <h1 className={PAGE_HEADING}>Add program</h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Gate searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
