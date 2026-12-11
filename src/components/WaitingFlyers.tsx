import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { LifecycleButton } from "@/components/LifecycleButtons";
import { OWN_FLYER_LINE } from "@/lib/flyer/reviewFlyer";
import type { WaitingRow } from "@/lib/flyer/waitingRows";

type FormAction = (formData: FormData) => void | Promise<void>;

export const WAITING_TITLE = "Waiting for you";
export const WAITING_EMPTY = "Nothing waiting.";
export const PARTICIPANT_LABEL = "Submitted by a participant";

// Flyer Drop v2: participants' flyers waiting for a navigator, above Pending reports. Approve puts one live; Reject
// retires it (never deleted). Both are two-step. Your own flyer can't be approved by you (another navigator does it);
// you may reject it, as a withdraw. The server checks all of this again.
export function WaitingFlyers({
  rows,
  approve,
  reject,
}: {
  rows: WaitingRow[];
  approve: (id: string) => FormAction;
  reject: (id: string) => FormAction;
}) {
  return (
    <section aria-labelledby="waiting-flyers-title" className="flex flex-col gap-3">
      <h2 id="waiting-flyers-title" className="font-heading text-xl font-semibold">
        {WAITING_TITLE}
      </h2>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">{WAITING_EMPTY}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
              <div className="min-w-0">
                <p className="font-medium">{r.name}</p>
                <p className="text-sm text-muted-foreground">
                  {r.orgName} · {r.pay}
                </p>
                <p className="text-sm text-muted-foreground">
                  {PARTICIPANT_LABEL} · Sent {r.sentOn}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/navigator/programs/${r.id}/edit`} className={buttonVariants({ variant: "outline" }) + " h-10"}>
                  Edit<span className="sr-only"> {r.name}</span>
                </Link>
                {r.mine ? (
                  <p className="text-sm text-muted-foreground">{OWN_FLYER_LINE}</p>
                ) : (
                  <LifecycleButton kind="approve" programName={r.name} action={approve(r.id)} />
                )}
                <LifecycleButton kind="reject" programName={r.name} action={reject(r.id)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
