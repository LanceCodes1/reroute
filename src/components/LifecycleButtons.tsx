"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { buttonVariants } from "@/components/ui/button";
import { CONFIRM_DELAY_MS, confirmReady } from "@/lib/lifecycleConfirm";

type FormAction = (formData: FormData) => void | Promise<void>;

const outline = buttonVariants({ variant: "outline" }) + " h-10 cursor-pointer disabled:cursor-not-allowed";

const TEXT = {
  retire: { start: "Retire", yes: "Yes, retire", pending: "Retiring…" },
  unretire: { start: "Un-retire", yes: "Yes, make it public again", pending: "Restoring…" },
  // Flyer Drop v2: a participant's pending flyer.
  approve: { start: "Approve", yes: "Yes, show it", pending: "Approving…" },
  reject: { start: "Reject", yes: "Yes, reject", pending: "Rejecting…" },
} as const;

// Inside the form, so it can read the pending state of its own submit.
function ConfirmStep({
  kind,
  programName,
  ready,
  armedAt,
  onCancel,
}: {
  kind: keyof typeof TEXT;
  programName: string;
  ready: boolean;
  armedAt: number;
  onCancel: () => void;
}) {
  const { pending } = useFormStatus();
  const t = TEXT[kind];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* "Yes" stays disabled for CONFIRM_DELAY_MS, so a double-click on the first button can never confirm. */}
      <button type="button" className={outline} onClick={onCancel} disabled={pending} autoFocus>
        Cancel<span className="sr-only"> {t.start.toLowerCase()} {programName}</span>
      </button>
      <input type="hidden" name="confirm" value="yes" />
      <button
        type="submit"
        className={buttonVariants() + " h-10 cursor-pointer disabled:cursor-not-allowed"}
        disabled={!ready || pending}
        onClick={(e) => {
          // Belt and braces: a click inside the delay never submits, even if the button rendered enabled.
          if (!confirmReady(armedAt, Date.now())) e.preventDefault();
        }}
      >
        {pending ? t.pending : t.yes}
        <span className="sr-only"> {programName}</span>
      </button>
    </div>
  );
}

// Retire / Un-retire with an inline two-step confirm. No browser dialogs; the server also requires confirm=yes.
export function LifecycleButton({
  kind,
  programName,
  action,
}: {
  kind: keyof typeof TEXT;
  programName: string;
  action: FormAction;
}) {
  const [armedAt, setArmedAt] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (armedAt === null) return;
    const timer = setTimeout(() => setReady(true), CONFIRM_DELAY_MS);
    return () => clearTimeout(timer);
  }, [armedAt]);

  if (armedAt === null) {
    return (
      <button
        type="button"
        className={outline}
        onClick={() => {
          setReady(false);
          setArmedAt(Date.now());
        }}
      >
        {TEXT[kind].start}
        <span className="sr-only"> {programName}</span>
      </button>
    );
  }

  return (
    <form action={action}>
      <ConfirmStep
        kind={kind}
        programName={programName}
        ready={ready}
        armedAt={armedAt}
        onCancel={() => {
          setArmedAt(null);
          setReady(false);
        }}
      />
    </form>
  );
}

function ConfirmSubmit({ programName }: { programName: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={outline} disabled={pending}>
      {pending ? "Confirming…" : "Confirm"}
      <span className="sr-only"> {programName}</span>
    </button>
  );
}

// Confirm isn't destructive, so it stays one click, but it still can't double-submit.
export function ConfirmButton({ programName, action }: { programName: string; action: FormAction }) {
  return (
    <form action={action}>
      <ConfirmSubmit programName={programName} />
    </form>
  );
}
