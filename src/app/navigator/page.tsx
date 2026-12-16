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
import { ConfirmButton, LifecycleButton } from "@/components/LifecycleButtons";
import { splitByStatus } from "@/lib/lifecycleConfirm";
import { JOB_ANSWER_LABEL } from "@/lib/reports/reportLabels";
import { PendingReportRow } from "@/components/PendingReportRow";
import { PageShell } from "@/components/PageShell";
import { AdminGuide } from "@/components/AdminGuide";
import { ADMIN_SIGN_IN_HREF } from "@/lib/signInReturn";
import { flyerDropEnabled } from "@/lib/flyer/flyerCap";
import { FlyerDropCard } from "@/components/FlyerDropCard";
import { PARTICIPANT_LABEL, WaitingFlyers } from "@/components/WaitingFlyers";
import { toWaitingRows } from "@/lib/flyer/waitingRows";
import { OWN_FLYER_LINE } from "@/lib/flyer/reviewFlyer";
import { DEMO_LINE } from "@/lib/demoProps";
import { approveFlyerAction, rejectFlyerAction } from "./flyerActions";
import { PAGE_HEADING } from "@/lib/pageHeading";

export const metadata: Metadata = { title: "Admin · Navigator | Reroute" };

function SignOut() {
  return (
    <SignOutButton>
      <button type="button" className={buttonVariants({ variant: "outline" })}>
        Sign out
      </button>
    </SignOutButton>
  );
}

type ProgramRow = Awaited<ReturnType<typeof prisma.program.findMany>>[number];

function ProgramSummary({ program: p }: { program: ProgramRow }) {
  return (
    <div className="min-w-0">
      <p className="font-medium">
        {p.name}
        {p.status === "retired" && <span className="ml-2 text-sm text-muted-foreground">(retired)</span>}
      </p>
      <p className="text-sm text-muted-foreground">{p.orgName} · {formatPay(toPayInfo(p))}</p>
      <p className="text-sm text-muted-foreground">
        {p.lastConfirmedAt ? `Confirmed ${formatPacificDate(p.lastConfirmedAt, "day")}` : "Not confirmed yet"}
      </p>
    </div>
  );
}

function EditLink({ id, name }: { id: string; name: string }) {
  return (
    <Link href={`/navigator/programs/${id}/edit`} className={buttonVariants({ variant: "outline" }) + " h-10"}>
      Edit<span className="sr-only"> {name}</span>
    </Link>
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
  unconfirmed: "Nothing changed: that action needs the \"Yes\" step to confirm.",
  // Flyer Drop v2 (words flagged for Lance's OK in docs/logs/flyer-participants.md).
  flyer_approved: "Flyer approved. It's live on the public pages now.",
  flyer_rejected: "Flyer rejected. It's in Retired programs.",
  flyer_own: OWN_FLYER_LINE,
  demo_kept: DEMO_LINE, // Demo Day props: nothing was written
};

async function NavigatorGate({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { userId } = await auth();

  if (!userId) {
    return (
      <section className="flex flex-col items-start gap-4">
        <p>Sign in to use Admin · Navigator tools.</p>
        <Link href={ADMIN_SIGN_IN_HREF} className={buttonVariants()}>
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
        <p>You don&apos;t have Admin · Navigator access.</p>
        <p className="text-sm text-muted-foreground">
          If you think this is wrong, ask the Reroute team to add the navigator role to your account.
        </p>
        <SignOut />
      </section>
    );
  }

  const { saved } = await searchParams;
  // Admin only: submittedBy is asked for by name (it's left out by default) to mark participants' flyers and your own.
  // It's used on the server only; the page shows labels, never the id.
  const programs = await prisma.program.findMany({ orderBy: { name: "asc" }, omit: { submittedBy: false } });
  // Three lists: active, waiting (participants' flyers) and retired, so Un-retire is never where Retire was, and a
  // waiting flyer is never beside Un-retire.
  const { active, waiting, retired } = splitByStatus(programs);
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
          className={`rounded-lg border bg-card px-4 py-2 text-sm ${saved === "failed" || saved === "unconfirmed" ? "border-destructive text-destructive" : "border-primary"}`}
        >
          {SAVED_MESSAGES[saved]}
        </p>
      )}
      {/* Flyer Drop (Lance, Dec 9): a card at the top, hard to miss; hidden with FLYER_DROP_DISABLED=1. */}
      {flyerDropEnabled(process.env.FLYER_DROP_DISABLED) && <FlyerDropCard />}
      {/* U51: admins only (after the role check above). */}
      <AdminGuide />
      {/* Flyer Drop v2: participants' flyers, oldest first. Nothing here is on a public page until approved. */}
      <WaitingFlyers
        rows={toWaitingRows(waiting, userId)}
        approve={(id) => approveFlyerAction.bind(null, id)}
        reject={(id) => rejectFlyerAction.bind(null, id)}
      />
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
        <Link href="/navigator/programs/new" className={buttonVariants({ size: "lg" }) + " h-11"}>
          Add program
        </Link>
      </div>
      {active.length === 0 ? (
        <p className="text-muted-foreground">No active programs.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {active.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
              <ProgramSummary program={p} />
              <div className="flex flex-wrap items-center gap-2">
                <EditLink id={p.id} name={p.name} />
                <ConfirmButton programName={p.name} action={confirmProgramAction.bind(null, p.id)} />
                <LifecycleButton kind="retire" programName={p.name} action={retireProgramAction.bind(null, p.id)} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {/* Collapsed by default; Un-retire only exists down here. */}
      <details className="mt-4 rounded-xl border p-4">
        <summary className="cursor-pointer font-heading text-xl font-semibold">
          Retired programs ({retired.length})
        </summary>
        <p className="mt-2 text-sm text-muted-foreground">Hidden from public pages, compare, Ari and MCP.</p>
        {retired.length === 0 ? (
          <p className="mt-3 text-muted-foreground">No retired programs.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {retired.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
                <div className="min-w-0">
                  <ProgramSummary program={p} />
                  {p.submittedBy && <p className="text-sm text-muted-foreground">{PARTICIPANT_LABEL}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <EditLink id={p.id} name={p.name} />
                  {/* Your own rejected flyer can't come back through you (the server refuses it too). */}
                  {p.submittedBy === userId ? (
                    <p className="text-sm text-muted-foreground">{OWN_FLYER_LINE}</p>
                  ) : (
                    <LifecycleButton
                      kind="unretire"
                      programName={p.name}
                      action={unretireProgramAction.bind(null, p.id)}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </details>
      <div>
        <SignOut />
      </div>
    </section>
  );
}

export default function NavigatorPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  return (
    <PageShell width="reading">
      <h1 className={PAGE_HEADING}>Admin · Navigator</h1>
      <p className="text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Role-based access:</span> only admins can add, edit, confirm,
        retire, and approve reports.
      </p>
      <Suspense fallback={<p className="text-muted-foreground">Checking sign-in…</p>}>
        <NavigatorGate searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
