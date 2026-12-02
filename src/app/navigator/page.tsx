import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { SignOutButton } from "@clerk/nextjs";
import { buttonVariants } from "@/components/ui/button";
import { isNavigator } from "@/lib/isNavigator";
import { prisma } from "@/lib/prisma";
import { formatPay } from "@/lib/formatPay";
import { toPayInfo } from "@/lib/toProgramCard";
import { formatPacificDate } from "@/lib/formatPacificDate";
import { confirmProgramAction, retireProgramAction, unretireProgramAction } from "./actions";
import { JOB_ANSWER_LABEL } from "@/lib/reports/reportLabels";
import { PendingReportRow } from "@/components/PendingReportRow";

export const metadata: Metadata = { title: "Navigator | Reroute" };

function SignOut() {
  return (
    <SignOutButton>
      <button type="button" className={buttonVariants({ variant: "outline" })}>
        Sign out
      </button>
    </SignOutButton>
  );
}

// Request-time gate: the role is read from Clerk on the server, never trusted from the client.
const SAVED_MESSAGES: Record<string, string> = {
  created: "Program added.",
  updated: "Program saved.",
  retired: "Program retired. It is hidden from the public pages.",
  unretired: "Program un-retired. It is visible again.",
  confirmed: "Program confirmed.",
  approved: "Report approved. It now counts in that program's numbers.",
  rejected: "Report rejected. It won't count.",
  failed: "Couldn't update that program. Please try again.",
};

const actionButton = buttonVariants({ variant: "outline" }) + " cursor-pointer";

async function NavigatorGate({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { userId } = await auth();

  if (!userId) {
    return (
      <section className="flex flex-col items-start gap-4">
        <p>Sign in to use navigator tools.</p>
        <Link href="/sign-in" className={buttonVariants()}>
          Sign in
        </Link>
      </section>
    );
  }

  // publicMetadata isn't in the default session token, so fetch the user record.
  const user = await currentUser();

  if (!isNavigator(user?.publicMetadata)) {
    return (
      <section className="flex flex-col items-start gap-4">
        <p>You don&apos;t have navigator access.</p>
        <p className="text-sm text-muted-foreground">
          If you think this is wrong, ask the Reroute team to add the navigator role to your account.
        </p>
        <SignOut />
      </section>
    );
  }

  const { saved } = await searchParams;
  const programs = await prisma.program.findMany({ orderBy: { name: "asc" } });
  // Oldest first, so nothing waits forever at the bottom of the queue.
  const pending = await prisma.outcomeReport.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "asc" },
    take: 100,
    select: { id: true, exitDate: true, jobWithin90Days: true, createdAt: true, program: { select: { name: true } } },
  });

  return (
    <section className="flex flex-col gap-4">
      {saved && SAVED_MESSAGES[saved] && (
        <p
          role="status"
          className={`rounded-lg border bg-card px-4 py-2 text-sm ${saved === "failed" ? "border-destructive text-destructive" : "border-primary"}`}
        >
          {SAVED_MESSAGES[saved]}
        </p>
      )}
      <h2 className="font-heading text-xl font-semibold">Pending reports</h2>
      <p className="text-sm text-muted-foreground">
        Reports from the public form. Only approved reports count in outcome numbers.
      </p>
      {pending.length === 0 ? (
        <p className="text-muted-foreground">No reports waiting.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {pending.map((r) => (
            <PendingReportRow
              key={r.id}
              report={{
                id: r.id,
                programName: r.program.name,
                leftMonth: formatPacificDate(r.exitDate, "month"),
                answer: JOB_ANSWER_LABEL[r.jobWithin90Days],
                sentOn: formatPacificDate(r.createdAt, "day"),
              }}
            />
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="mt-4 font-heading text-xl font-semibold">Programs</h2>
        <Link href="/navigator/programs/new" className={buttonVariants({ size: "lg" })}>
          Add program
        </Link>
      </div>
      {programs.length === 0 ? (
        <p className="text-muted-foreground">No programs yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {programs.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
              <div className="min-w-0">
                <p className="font-medium">
                  {p.name}
                  {p.status === "retired" && (
                    <span className="ml-2 text-sm text-muted-foreground">(retired)</span>
                  )}
                </p>
                <p className="text-sm text-muted-foreground">{p.orgName} · {formatPay(toPayInfo(p))}</p>
                <p className="text-sm text-muted-foreground">
                  {p.lastConfirmedAt ? `Confirmed ${formatPacificDate(p.lastConfirmedAt, "day")}` : "Not confirmed yet"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/navigator/programs/${p.id}/edit`} className={buttonVariants({ variant: "outline" })}>
                  Edit<span className="sr-only"> {p.name}</span>
                </Link>
                {p.status === "active" ? (
                  <>
                    <form action={confirmProgramAction.bind(null, p.id)}>
                      <button type="submit" className={actionButton}>
                        Confirm<span className="sr-only"> {p.name}</span>
                      </button>
                    </form>
                    <form action={retireProgramAction.bind(null, p.id)}>
                      <button type="submit" className={actionButton}>
                        Retire<span className="sr-only"> {p.name}</span>
                      </button>
                    </form>
                  </>
                ) : (
                  <form action={unretireProgramAction.bind(null, p.id)}>
                    <button type="submit" className={actionButton}>
                      Un-retire<span className="sr-only"> {p.name}</span>
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <div>
        <SignOut />
      </div>
    </section>
  );
}

export default function NavigatorPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 bg-background px-4 py-8">
      <p className="rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
        Sample data, not real opportunities.
      </p>
      <h1 className="font-heading text-3xl font-semibold text-primary">Navigator</h1>
      <Suspense fallback={<p className="text-muted-foreground">Checking sign-in…</p>}>
        <NavigatorGate searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
