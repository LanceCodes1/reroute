import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { PageShell } from "@/components/PageShell";
import { FlyerDrop } from "@/components/FlyerDrop";
import { FlyerSent, FlyerSignedOut } from "@/components/FlyerParticipant";
import { flyerParticipantsEnabled } from "@/lib/flyer/flyerCap";
import { FLYER_PAGE_TITLE, PARTICIPANT_ENDPOINT, PARTICIPANT_INTRO, SEND_LABEL, sentLines } from "@/lib/flyer/participantPage";
import { sendFlyerAction } from "./actions";
import { PAGE_HEADING } from "@/lib/pageHeading";

export const metadata: Metadata = { title: "Send a flyer | Reroute" };

// Flyer Drop v2: any signed-in person photographs a flyer, checks the AI draft, and sends it to a navigator. It stays
// off every public page until a navigator approves it. Off with FLYER_DROP_PARTICIPANTS_DISABLED=1 (or FLYER_DROP_DISABLED=1).
async function Gate({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { FLYER_DROP_DISABLED, FLYER_DROP_PARTICIPANTS_DISABLED } = process.env;
  if (!flyerParticipantsEnabled({ FLYER_DROP_DISABLED, FLYER_DROP_PARTICIPANTS_DISABLED })) notFound();
  const { userId } = await auth();
  if (!userId) return <FlyerSignedOut />;
  const { sent } = await searchParams;
  if (sent !== undefined) return <FlyerSent lines={sentLines(sent)} />;
  return (
    <FlyerDrop
      hideConditions
      samples
      fillCue
      action={sendFlyerAction}
      endpoint={PARTICIPANT_ENDPOINT}
      submitLabel={SEND_LABEL}
      title={FLYER_PAGE_TITLE}
      intro={PARTICIPANT_INTRO}
    />
  );
}

export default function FlyerDropPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  return (
    <PageShell width="reading">
      <h1 className={PAGE_HEADING}>{FLYER_PAGE_TITLE}</h1>
      <Suspense fallback={<p className="text-muted-foreground">Checking sign-in…</p>}>
        <Gate searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
