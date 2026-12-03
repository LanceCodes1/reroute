"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewReportAction, type ReviewState } from "@/app/navigator/actions";

export type PendingReportView = {
  id: string;
  programName: string;
  leftMonth: string; // "Mar 2026"
  answer: string; // display label
  sentOn: string; // "Dec 2, 2026" (Pacific)
};

const MAX_REASON = 500;

// One pending report: Approve, or Reject with an optional reason. The server re-checks the role.
export function PendingReportRow({ report }: { report: PendingReportView }) {
  const [rejecting, setRejecting] = useState(false);
  const [approveState, approve, approving] = useActionState<ReviewState, FormData>(
    reviewReportAction.bind(null, report.id, "approved"),
    null,
  );
  const [rejectState, reject, rejectingPending] = useActionState<ReviewState, FormData>(
    reviewReportAction.bind(null, report.id, "rejected"),
    null,
  );
  const busy = approving || rejectingPending;
  const message = approveState?.message ?? rejectState?.message;
  const reasonId = `reason-${report.id}`;

  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="min-w-0">
        <p className="font-medium">{report.programName}</p>
        <p className="text-sm text-muted-foreground">
          Left {report.leftMonth} · {report.answer} · Sent {report.sentOn}
        </p>
      </div>

      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}

      {!rejecting ? (
        <div className="flex flex-wrap gap-3">
          <form action={approve}>
            <Button type="submit" disabled={busy}>
              {approving ? "Approving…" : "Approve"}
              <span className="sr-only"> report for {report.programName}</span>
            </Button>
          </form>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setRejecting(true)}>
            Reject…<span className="sr-only"> report for {report.programName}</span>
          </Button>
        </div>
      ) : (
        <form action={reject} className="flex flex-col gap-2">
          <Label htmlFor={reasonId}>Reason (optional)</Label>
          <Textarea id={reasonId} name="reason" maxLength={MAX_REASON} className="min-h-20 text-base" />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="destructive" disabled={busy}>
              {rejectingPending ? "Rejecting…" : "Reject report"}
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}
