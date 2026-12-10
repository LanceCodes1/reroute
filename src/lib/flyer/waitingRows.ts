import { formatPay } from "@/lib/formatPay";
import { formatPacificDate } from "@/lib/formatPacificDate";
import { toPayInfo, type PayFieldsInput } from "@/lib/toProgramCard";

// Flyer Drop v2: pending flyers → rows for "Waiting for you". Oldest first, so nothing waits forever at the bottom.
// The sender's Clerk id is used only to mark the caller's own flyer and never leaves this function.
export type WaitingRow = { id: string; name: string; orgName: string; pay: string; sentOn: string; mine: boolean };

type PendingProgram = PayFieldsInput & {
  id: string;
  name: string;
  orgName: string;
  submittedBy: string | null;
  createdAt: Date;
};

export function toWaitingRows(programs: PendingProgram[], callerId: string): WaitingRow[] {
  return [...programs]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((p) => ({
      id: p.id,
      name: p.name,
      orgName: p.orgName,
      pay: formatPay(toPayInfo(p)),
      sentOn: formatPacificDate(p.createdAt, "day"),
      mine: p.submittedBy !== null && p.submittedBy === callerId,
    }));
}
